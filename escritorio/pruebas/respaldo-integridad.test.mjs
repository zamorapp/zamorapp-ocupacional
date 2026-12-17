import assert from 'node:assert/strict'
import {test} from 'node:test'
import {randomUUID} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {crearIndice,seleccionar,relaciones} from '../puerta/referencias-respaldo.mjs'

function preparar(){
  const org=randomUUID(), id=randomUUID(), cuenta=randomUUID(), lote=randomUUID()
  const tablas={'auth.users':[{id:cuenta,email:'inexistente@example.invalid',encrypted_password:'omitir'}],
    'public.organizaciones':[{id:org}],'public.importaciones':[{id:lote,org_id:org,origen:'ejemplo',etapa:'ensayo',resumen:{n:1},creado_en:'2026-01-01',creado_por:cuenta}]}
  const filas=relaciones.map(({hija,padre,columnas})=>{
    const ref=padre==='auth.users'?cuenta:lote
    const fila={id:columnas==='id'?cuenta:id,org_id:hija==='public.perfiles'?null:org,[columnas]:ref}
    tablas[hija]=[fila]
    return {id:fila.id,org:fila.org_id,tabla:hija,ref}
  })
  const datos=gzipSync(JSON.stringify({fecha:'2026-01-01T12:34:56Z',tablas}))
  return {filas,datos,indice:crearIndice(datos,datos)}
}
test('coteja los 16 vínculos sin duplicar padres ni importar sesiones o correos',()=>{
 const {filas,indice}=preparar()
 const r=seleccionar(indice,filas)
 assert.equal(filas.length,16)
 assert.equal(r.usuarios.length,1)
 assert.deepEqual(Object.keys(r.usuarios[0]),['id'])
 assert.equal(r.cargas.length,1)
 assert.doesNotMatch(JSON.stringify(indice),/encrypted_password|example\.invalid|omitir/)
})
test('una copia ya completa no recibe altas',()=>{
 const {indice}=preparar()
 assert.deepEqual(seleccionar(indice,[]),{usuarios:[],cargas:[]})
})
test('no admite una relación asignada a otra organización, fila o lote',()=>{
 const {indice,filas}=preparar()
 for(const key of ['org','id','ref','tabla']){
   assert.throws(()=>seleccionar(indice,[{...filas[0],[key]:randomUUID()}]))
 }
})
test('no añade referencias inventadas, duplicadas o sin usuario de origen',()=>{
 const {indice,filas}=preparar()
 assert.throws(()=>seleccionar({...indice,lotes:[]},filas))
 assert.throws(()=>seleccionar({...indice,lotes:[...indice.lotes,...indice.lotes]},filas))
 assert.throws(()=>seleccionar({...indice,usuarios:[]},filas.slice(-1)))
})
test('rechaza copia remota truncada o con contenido distinto',()=>{
 const {datos}=preparar()
 assert.throws(()=>crearIndice(datos,datos.subarray(1)))
 assert.throws(()=>crearIndice(datos,preparar().datos))
})
