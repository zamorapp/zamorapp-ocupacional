// Control local opcional para el titular. La comprobación está fuera del ciclo de sincronización.
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { randomUUID,createHash } from 'node:crypto'
import { setTimeout as esperar } from 'node:timers/promises'
import { comprobarCarpeta,marcaDrive } from './referencias-respaldo.mjs'

export const carpetaControl=datos=>path.join(path.dirname(datos),'control-respaldo')
export const habilitado=datos=>fs.existsSync(carpetaControl(datos))
const regla=datos=>JSON.parse(fs.readFileSync(path.join(carpetaControl(datos),'config.json'),'utf8'))
const exigir=(ok,msg)=>{if(!ok)throw Error(msg)}
async function hash(f){
  const h=createHash('sha256')
  for await(const bloque of fs.createReadStream(f))h.update(bloque)
  return h.digest('hex').toUpperCase()
}
export function verificarDestino(datos,carpeta){
  try{comprobarCarpeta(carpeta,regla(datos))}
  catch{throw Error('No se pudo confirmar la carpeta privada de Drive. Se conserva la copia local.')}
}
export async function recuperar({datos,pgBin,stubs},dump,tar){
  const control=carpetaControl(datos)
  const entrada=await hash(dump), paquete=tar?await hash(tar):''
  const nuevo=dump+'.verificado'
  exigir(!fs.existsSync(nuevo),'Ya existe una verificación de esta copia.')
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(systemroot|windir|TEMP|tmp|USERPROFILE|APPDATA|LOCALAPPDATA|COMSPEC|systemdrive|USERName|USERDOMAIN|PROCESSOR_ARCHITECTURE|ProgramFiles)$/i.test(k)))
  const args=[fileURLToPath(new URL('./recuperacion-aislada.mjs',import.meta.url)),control,pgBin,dump,tar||'',entrada,paquete,stubs]
  const resultado=await new Promise((ok,mal)=>{
    const p=spawn(process.execPath,args,{env,windowsHide:true,cwd:control,stdio:['ignore','pipe','ignore']})
    let s=''
    p.stdout.on('data',v=>{if(s.length<32768)s+=v})
    p.on('error',()=>mal(Error('No se pudo iniciar la prueba aislada.')))
    p.on('close',code=>{
      let r
      try{r=JSON.parse(s)}catch{}
      if(code!==0||!r?.correcto||!r?.amcheck||!r.servidorCerrado||!r.temporalesRetirados||r.restauracionEstricta?.pendientes!==0){
        mal(Error('Copia local pendiente de validación. Revisar '+(r?.fallo||'el ensayo aislado')+' y las referencias diarias.'))
      }else ok(r)
    })
  })
  exigir(await hash(nuevo)===resultado.huella&&await hash(dump)===entrada&&(!tar||await hash(tar)===paquete),'El contenido cambió durante la restauración.')
  // Solo el volcado de esta ejecución. Ninguna copia anterior es destino de la operación.
  fs.renameSync(nuevo,dump)
  return {...resultado,huellaAdjuntos:paquete}
}
export async function verificarSubida(datos,carpeta,archivos){
  verificarDestino(datos,carpeta)
  const esperados=[]
  for(const f of archivos){
    exigir(path.dirname(f)===carpeta,'Destino incorrecto')
    esperados.push({archivo:path.basename(f),bytes:fs.statSync(f).size,sha256:await hash(f)})
  }
  for(let i=0;i<=12;i++){
    if(i)await esperar(5000)
    try{
      verificarDestino(datos,carpeta)
      for(const [j,f] of archivos.entries()){
        const m=marcaDrive(f)
        exigir((await hash(f))===esperados[j].sha256&&marcaDrive(f)===m,'Drive aún no está al día.')
      }
      return esperados
    }catch{}
  }
  throw Error('Copia local comprobada. Drive aún no confirmó los archivos cifrados.')
}
export function registrar(datos,copia,informe){
  const f=path.join(carpetaControl(datos),copia+'.json')
  const tmp=f+'.'+randomUUID()+'.tmp'
  try{
    fs.writeFileSync(tmp,JSON.stringify(informe),{flag:'wx',mode:0o600,flush:true})
    fs.renameSync(tmp,f)
  }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
}
