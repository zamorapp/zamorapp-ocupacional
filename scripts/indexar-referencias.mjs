// Se invoca después del respaldo diario y únicamente con los archivos de las dos unidades.
import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {crearIndice,marcaDrive,comprobarCarpeta,sha} from '../escritorio/puerta/referencias-respaldo.mjs'
const [carpeta,local,externo]=process.argv.slice(2)
let paso='configuración'
try{
  const regla=JSON.parse(fs.readFileSync(path.join(carpeta,'config.json'),'utf8'))
  const diaria=path.dirname(externo), privada=path.dirname(diaria)
  const nombre=path.basename(local)
  const validar=()=>{
    comprobarCarpeta(privada,regla)
    if(marcaDrive(diaria)!==regla.diaria||nombre!==path.basename(externo)||!/^respaldo-\d{4}(?:-\d\d){5}\.json\.gz$/.test(nombre)||!fs.statSync(local).isFile())throw Error()
    return marcaDrive(externo)
  }
  paso='destino privado'
  const marca=validar()
  paso='huellas y referencias'
  const indice=crearIndice(fs.readFileSync(local),fs.readFileSync(externo))
  if('respaldo-'+indice.fecha.slice(0,19).replace(/[T:]/g,'-')+'.json.gz'!==nombre||validar()!==marca)throw Error()
  const archivo=path.join(carpeta,'referencias.json')
  if(fs.existsSync(archivo)){
    const previa=JSON.parse(fs.readFileSync(archivo,'utf8'))
    if(Date.parse(previa.fecha)>Date.parse(indice.fecha)||(previa.fecha===indice.fecha&&previa.digest!==indice.digest))throw Error()
  }
  paso='guardado privado'
  const tmp=archivo+'.'+randomUUID()+'.tmp'
  const texto=JSON.stringify(indice)
  try{
    fs.writeFileSync(tmp,texto,{flag:'wx',mode:0o600,flush:true})
    if(sha(fs.readFileSync(tmp))!==sha(texto))throw Error()
    fs.renameSync(tmp,archivo)
  }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
  console.log(JSON.stringify({ok:true,corte:indice.fecha,huellas:true,drive:true,relaciones:16,enlaces:indice.enlaces.length}))
}catch{
  console.log(JSON.stringify({ok:false,paso}));process.exitCode=1
}
