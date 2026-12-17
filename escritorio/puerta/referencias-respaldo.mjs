// Índice mínimo para conciliar la réplica con el respaldo diario. Nunca se distribuye a clientes.
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import fs from 'node:fs'

export const relaciones = [
  ...["clinico.aptitudes","clinico.consultas","clinico.diagnosticos","clinico.historia_laboral","clinico.reposos","public.dependencias","public.empresas","public.eventos","public.lista_items","public.puestos","public.sedes","public.trabajadores"].map(hija=>({hija,columnas:'lote_importacion',padre:'public.importaciones'})),
  ...[['public.citas','solicitada_por'],['public.ordenes_evaluacion','solicitada_por'],['public.miembros','usuario_id'],['public.perfiles','id']].map(([hija,columnas])=>({hija,columnas,padre:'auth.users'}))
]
export const sha = bytes=>createHash('sha256').update(bytes).digest('hex')
const enlace=(tabla,id,org,ref)=>sha(JSON.stringify([tabla,id,org??null,ref]))
const exigir=(ok,msg)=>{if(!ok)throw Error(msg)}
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(x)
export function crearIndice(local,remoto){
  const digest=sha(local)
  exigir(digest===sha(remoto),'Las dos copias diarias difieren')
  const {fecha,tablas}=JSON.parse(gunzipSync(local,{maxOutputLength:512*1024*1024}))
  exigir(Number.isFinite(Date.parse(fecha))&&tablas,'Corte no válido')
  const usuarios=tablas['auth.users'].map(x=>x.id)
  const lotes=tablas['public.importaciones'].map(({id,org_id,origen,etapa,resumen,creado_por,creado_en,revertido_en})=>({id,org_id,origen,etapa,resumen,creado_por,creado_en,revertido_en}))
  exigir(usuarios.every(uuid)&&new Set(usuarios).size===usuarios.length,'Cuentas ambiguas')
  const instituciones=new Set(tablas['public.organizaciones'].map(x=>x.id))
  const porId=new Map(lotes.map(x=>[x.id,x]))
  exigir(porId.size===lotes.length&&lotes.every(x=>uuid(x.id)&&instituciones.has(x.org_id)&&x.creado_en&&(!x.creado_por||usuarios.includes(x.creado_por))),'Lotes sin respaldo')
  const enlaces=[]
  for(const {hija,padre,columnas} of relaciones){
    exigir(Array.isArray(tablas[hija]),'Falta una tabla de control')
    for(const x of tablas[hija]){
      const ref=x[columnas]
      if(ref==null)continue
      exigir(uuid(ref)&&uuid(x.id)&&(hija==='public.perfiles'||uuid(x.org_id)),'Identidad de la fila incompleta')
      exigir(padre==='auth.users'?usuarios.includes(ref):porId.get(ref)?.org_id===x.org_id,'Relación de origen sin validar')
      enlaces.push(enlace(hija,x.id,x.org_id,ref))
    }
  }
  return {version:1,fecha,digest,usuarios:usuarios.map(x=>sha(x)),lotes,enlaces}
}

export function seleccionar(indice,filas){
  exigir(indice?.version===1&&/^[0-9a-f]{64}$/.test(indice.digest),'Índice no válido')
  const validos=new Set(indice.enlaces), cuentas=new Set(indice.usuarios)
  const ids=new Set(), lotes=new Map()
  for(const {tabla,id,org,ref} of filas){
    const f=relaciones.find(x=>x.hija===tabla)
    exigir(f&&uuid(ref)&&validos.has(enlace(tabla,id,org,ref)),'Vínculo sin cotejar')
    if(f.padre==='auth.users'){
      exigir(cuentas.has(sha(ref)),'Cuenta no confirmada')
      ids.add(ref)
    }else{
      const candidatos=indice.lotes.filter(x=>x.id===ref && x.org_id===org)
      exigir(candidatos.length===1,'Lote ambiguo')
      const lote=candidatos[0]
      exigir(lote.creado_en&&(!lote.creado_por||cuentas.has(sha(lote.creado_por))),'Autor no confirmado')
      lotes.set(ref,lote)
    }
  }
  return {usuarios:[...ids].map(id=>({id})),cargas:[...lotes.values()]}
}

// Identidad expuesta por el cliente de Drive. Un archivo provisional no acredita sincronización.
export function marcaDrive(ruta){
  const dato=fs.readFileSync(ruta+':user.drive.id','utf8').replace(/\0/g,'').trim()
  exigir(/^[A-Za-z0-9_-]{12,118}$/.test(dato)&&!/^(local|pending|temp|provisional|tmp|new)[_-]/i.test(dato),'Drive no confirmó el archivo')
  return sha(dato)
}
export function comprobarCarpeta(ruta,regla){
  exigir(regla?.version===1&&marcaDrive(ruta)===regla.privada,'Destino no verificado')
}
