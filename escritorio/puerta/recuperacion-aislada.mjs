// Subproceso de Escritorio. Solo opera sobre el volcado recién creado y dos bases temporales.
// La entrada y la salida se autentican con huellas por el llamador. No recibe la clave de respaldo.
import fs from 'node:fs'
import path from 'node:path'
import net from 'node:net'
import { spawnSync } from 'node:child_process'
import { randomBytes, createHash } from 'node:crypto'
import { relaciones as metasRel, seleccionar } from './referencias-respaldo.mjs'
import { listar, desempaquetar } from './tar.mjs'
const { join, basename, dirname }=path
const real=fs.realpathSync
const comprobar=(ok,detalle)=>{ if(!ok) sinDatos(detalle) }
const huella=b=>createHash('sha256').update(b).digest('hex').toUpperCase()
const hash=f=>huella(fs.readFileSync(f))
const [config,bin,entrada,paquete,esperado,esperadoTar,plantilla] = process.argv.slice(2)
const temp=real(config),pg=real(bin),dump=real(entrada),tar=paquete?real(paquete):null
const id=basename(dump,'.dump'),destino=dump+'.verificado'
const inicio=performance.now()
const salida={copia:id,etapas:[]}
function instCopias(){
  comprobar(/^zamorapp-\d{8}-\d{6}(?:-\d+)?$/.test(id)&&basename(dump)===id+'.dump','archivo')
  comprobar(hash(dump)===esperado&&(!tar||hash(tar)===esperadoTar),'orígenes')
}
function sinDatos(m){const e=new Error(m);e.comprobacion=m;throw e}
function controlesIngreso(sql,poner){
  const nube=JSON.parse(fs.readFileSync(join(temp,'referencias.json'),'utf8'))
  const lineas=metasRel.map(({hija,columnas,padre})=>{
    const org=hija==='public.perfiles'?'null::uuid':'h.org_id'
    return "SELECT '"+hija+"' as tabla,h.id,"+org+" as org,h."+columnas+" as ref FROM "+hija+" h LEFT JOIN "+padre+" p ON p.id=h."+columnas+" WHERE h."+columnas+" IS NOT NULL AND p.id IS NULL"
  })
  const faltantes=JSON.parse(sql("SELECT coalesce(json_agg(t),'[]') FROM ("+lineas.join(" UNION ALL ")+") t"))
  const {usuarios,cargas}=seleccionar(nube,faltantes)
  const json=datos=>"convert_from(decode('"+Buffer.from(JSON.stringify(datos),'utf8').toString('hex')+"','hex'),'UTF8')::jsonb"
  // Solo las claves de referencia. No se copian credenciales, correo ni metadatos de acceso.
  const identidades="SELECT id FROM jsonb_to_recordset("+json(usuarios)+") AS t(id uuid)"
  const registros="SELECT * FROM jsonb_populate_recordset(NULL::public.importaciones,"+json(cargas)+")"
  const insercion=[
    "BEGIN;",
    "INSERT INTO auth.users (id) "+identidades+";",
    "INSERT INTO public.importaciones (id,org_id,origen,etapa,resumen,creado_por,creado_en,revertido_en) SELECT id,org_id,origen,etapa,resumen,creado_por,creado_en,revertido_en FROM ("+registros+") i;",
    "SELECT count(*) FROM ("+registros+") n JOIN public.importaciones j ON j.id=n.id WHERE to_jsonb(n)=to_jsonb(j);",
    "SELECT count(*) FROM ("+identidades+") n JOIN auth.users u ON u.id=n.id WHERE u.email is null and u.raw_user_meta_data='{}'::jsonb and exists (select 1 from public.perfiles p where p.id=n.id) and exists (select 1 from public.miembros m where m.usuario_id=n.id);",
    "COMMIT;"
  ].join('\n')
  const cotejo=poner(insercion).trim().split(/\r?\n/)
  comprobar(cotejo.join(',')===[cargas.length,usuarios.length].join(','),'campos de origen')
  comprobar(sql('SELECT count(*) FROM ('+lineas.join(' UNION ALL ')+') v')==='0','persisten referencias')
  salida.reparacion={fechaFuente:nube.fecha,relaciones:new Set(faltantes.map(t=>t.tabla)).size,referencias: faltantes.length,lotes:cargas.length,usuarios:usuarios.length}
}
function comparar(a,b,adicional){
  const faltan=[],cambiadas=[]
  let n=0,m=0,conservadas=0
  for(const [k,original] of a.tablas){
    const nueva=b.tablas.get(k)
    comprobar(!!nueva,'tabla no recuperada')
    const nombre=k.split(' ')[1]
    const delta=adicional?(nombre==='auth.users'?salida.reparacion.usuarios:nombre==='public.importaciones'?salida.reparacion.lotes:0):0
    comprobar(nueva.n===original.n+delta,'diferencia en conteo de tabla')
    if(delta){
      const valores=new Map()
      for(const v of nueva.filas)valores.set(v,(valores.get(v)||0)+1)
      for(const v of original.filas){
        comprobar(valores.get(v)>0,'fila preexistente diferente')
        valores.set(v,valores.get(v)-1)
      }
      cambiadas.push(nombre)
    }else if(original.sha!==nueva.sha)faltan.push(nombre)
    n+=original.n;m+=nueva.n;conservadas+=original.n
  }
  const seq=a.secuencias.length===salida.indice.secuencias&&JSON.stringify(a.secuencias)===JSON.stringify(b.secuencias)
  comprobar(!faltan.length&&a.tablas.size===salida.indice.tablas&&a.tablas.size===b.tablas.size&&seq,'huellas o secuencias')
  return {tablas:b.tablas.size,filasOriginales:n,filasConservadas:conservadas,filasFinales:m,secuenciasVerificadas:a.secuencias.length,tablasConAltas:cambiadas}
}
const efimero=fs.mkdtempSync(join(temp,'valida-'))
const conjunto=join(efimero,'ensayo')
const pidFile=join(conjunto,'postmaster.pid')
function validarRuta(){
  comprobar(real(efimero)===efimero && dirname(efimero)===temp && /^valida-[A-Za-z0-9_-]{6}$/.test(basename(efimero)) && !fs.lstatSync(efimero).isSymbolicLink(),'ruta privada')
  if(fs.existsSync(conjunto))comprobar(real(conjunto)===conjunto && !fs.lstatSync(conjunto).isSymbolicLink(),'ruta de ensayo')
}
const env={...Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(systemroot|windir|TEMP|tmp|USERPROFILE|APPDATA|LOCALAPPDATA|COMSPEC|systemdrive|USERName|USERDOMAIN|PROCESSOR_ARCHITECTURE|ProgramFiles)$/i.test(k))),PATH:pg+';'+join(process.env.SystemRoot,'System32'),PGCONNECT_TIMEOUT:'5',PGSSLMODE:'disable',PGCLIENTENCODING:'UTF8',LC_ALL:'C',PGPASSWORD:randomBytes(36).toString('hex')}
let fase='preparación'
function exe(nombre,args,opciones={}){
  const r=spawnSync(join(pg,nombre+'.exe'),args,{windowsHide:true,cwd:efimero,env,encoding:'utf8',timeout:210000,maxBuffer:384*1024*1024,...opciones})
  if(r.status!==0){
    const msg=String(r.stderr||'')
    salida.errorMotor={programa:nombre,codigo:r.status,causa:r.error?.code||undefined,errores:(msg.match(/ERROR:/g)||[]).length,
      clases:[...new Set(msg.match(/role "[a-z_]+" does not exist|permission denied|authentication failed|violates foreign key constraint|could not create unique index|already exists|unrecognized configuration parameter|could not connect|timed out|cannot be implemented|could not load library|extension "[a-z_]+" is not available|connection refused|could not start server|could not open file|does not exist|invalid byte sequence|invalid locale|not supported|could not find|server stopped|could not create directory|access is denied/gi)||[])]}
    throw new Error('error de motor')
  }
  return r.stdout||''
}
function leerDatos(sql){
  const tablas=new Map(), secuencias=[]
  let activa=null,filas=[]
  for(const ln of sql.split(/\r?\n/)){
    if(activa!==null){
      if(ln==='\\.'){
        comprobar(!tablas.has(activa),'tabla repetida')
        tablas.set(activa,{n:filas.length,filas,sha:huella(filas.sort().join('\n'))})
        filas=[];activa=null
      }else filas.push(huella(ln))
    }else if(ln.startsWith('COPY ') && ln.endsWith(' FROM stdin;')) activa=ln
    else if(ln.startsWith('SELECT pg_catalog.setval('))secuencias.push(ln)
  }
  comprobar(!activa,'fin del volcado')
  return {tablas,secuencias:secuencias.sort()}
}
async function puertoAislado(){
  const server=net.createServer()
  await new Promise((ok,mal)=>server.once('error',mal).listen(0,'127.0.0.1',ok))
  const p=server.address().port
  await new Promise((ok,mal)=>server.close(e=>e?mal(e):ok()))
  comprobar(p>1024&&![5432,54329,54330,54331,6543].includes(p),'puerto')
  return String(p)
}
try{
  validarRuta()
  instCopias()
  comprobar(!fs.existsSync(destino),'colisión')
  fase='índice'
  const toc=exe('pg_restore',['--list',dump])
  const n=re=>toc.split('\n').filter(t=>re.test(t)).length
  salida.indice={tablas:n(/ TABLE DATA /),relaciones:n(/ FK CONSTRAINT /),secuencias:n(/ SEQUENCE SET /)}
  comprobar(salida.indice.tablas>0 && salida.indice.relaciones>=metasRel.length && !/ SUBSCRIPTION | FOREIGN SERVER | FOREIGN TABLE | SERVER - | PUBLICATION - /.test(toc),'índice')
  fase='initdb'
  const pwd=join(efimero,'solo-ensayo')
  fs.writeFileSync(pwd,env.PGPASSWORD+'\n',{mode:0o600,flag:'wx'})
  try{exe('initdb',['-D',conjunto,'-U','postgres','-E','UTF8','--locale=C','-A','scram-sha-256','--pwfile='+pwd,'--no-sync'])}finally{fs.unlinkSync(pwd)}
  validarRuta()
  const puerto=await puertoAislado()
  const nombre='ensayo_'+randomBytes(8).toString('hex')
  const cfg=['-h','127.0.0.1','-p',puerto,'-U','postgres','-w']
  fase='inicio'
  exe('pg_ctl',['start','-D',conjunto,'-w','-t','60','-l',join(efimero,'motor.log'),'-o','-p '+puerto+' -c listen_addresses=127.0.0.1 -c max_connections=12 -c shared_buffers=24MB -c maintenance_work_mem=24MB -c max_parallel_workers=0 -c wal_level=minimal -c max_wal_senders=0 -c log_statement=none -c log_min_error_statement=panic -c autovacuum=off'],{stdio:'ignore'})
  const sql=(q,dest=nombre)=>exe('psql',[...cfg,'-X','-qAt','-v','ON_ERROR_STOP=1','-d',dest,'-c',q]).trim()
  const comprobarServidor=dest=>{
    validarRuta()
    const d=sql("select current_setting('data_directory'), current_database(),inet_server_addr(), inet_server_port()",dest).split('|')
    comprobar(real(d[0])===conjunto && d[1]===dest && d[2]==='127.0.0.1' && d[3]===puerto,'servidor ajeno')
  }
  fase='aislamiento'
  comprobarServidor('postgres')
  sql('CREATE DATABASE '+nombre+' TEMPLATE template0','postgres')
  comprobarServidor(nombre)
  salida.aislamiento=true
  // Solo los nombres declarados en la plantilla local empaquetada. No ejecutar
  // su SQL ni transferir privilegios, contraseñas o membresías al ensayo.
  const nombres = [...fs.readFileSync(plantilla,'utf8').matchAll(/\bcreate\s+role\s+([a-z_][a-z0-9_]*)\s+nologin\b/gi)].map(m=>m[1])
  comprobar(nombres.includes('anon') && nombres.includes('authenticated'),'plantilla de roles')
  for(const rol of new Set([...nombres,'authenticator'])) {
    sql('CREATE ROLE "' + rol + '" NOLOGIN NOINHERIT NOBYPASSRLS')
  }
  const poner=texto=>exe('psql',[...cfg,'-X','-qAt','-v','ON_ERROR_STOP=1','-d',nombre,'-f','-'],{input:texto})
  const estructura=archivo=>{
    const ddl=exe('pg_restore',['--section=post-data','--no-owner','--file=-',archivo]).replaceAll('\r','')
    const re=/^ALTER TABLE ONLY ([a-z0-9_]+\.[a-z0-9_]+)\n +ADD CONSTRAINT ([a-z0-9_]+) FOREIGN KEY \(([a-z0-9_, ]+)\) REFERENCES ([a-z0-9_]+\.[a-z0-9_]+)\(([a-z0-9_, ]+)\)(?: [A-Z ]+)?;$/gmi
    const lista=Array.from(ddl.matchAll(re),x=>x[0]).sort()
    comprobar(lista.length===salida.indice.relaciones && !lista.some(x=>x.includes('NOT VALID')),'definición de relaciones')
    return lista
  }
  const originalDDL=estructura(dump)
  const censo=dest=>{
    comprobarServidor(dest)
    const [total,pendientes]=sql("select count(*), count(*) filter(where not convalidated) from pg_constraint where contype='f'",dest).split('|').map(Number)
    const indicesInvalidos=Number(sql('select count(*) from pg_index where not indisvalid or not indisready',dest))
    const triggersInactivos=Number(sql("select count(*) from pg_trigger where tgisinternal and tgenabled='D'",dest))
    const politicas=Number(sql("select count(*) from pg_policy",dest))
    const rls=Number(sql("select count(*) from pg_class where relrowsecurity",dest))
    comprobar(total===salida.indice.relaciones&&pendientes===0&&indicesInvalidos===0&&triggersInactivos===0,'integridad final')
    return {total,pendientes,indicesInvalidos,triggersInactivos,politicas,rls}
  }
  for(const seccion of ['pre-data','data','post-data']){
    if(seccion==='post-data'){
      fase='cotejo e incorporación de registros originales'
      comprobarServidor(nombre)
      controlesIngreso(sql,poner)
    }
    fase=seccion
    comprobarServidor(nombre)
    exe('pg_restore',[...cfg,'--exit-on-error','--single-transaction','--no-owner','--section='+seccion,'--dbname',nombre,dump])
    salida.etapas.push(seccion)
  }
  fase='comparación inicial'
  salida.primeraValidacion=censo(nombre)
  const baseOriginal=leerDatos(exe('pg_restore',['--data-only','--file=-',dump]))
  const nuevo=join(efimero,id+'.dump')
  exe('pg_dump',[...cfg,'--format=custom','--compress=6','--no-owner','--file',nuevo,'--dbname',nombre])
  const shaNuevo=hash(nuevo)
  comprobar(JSON.stringify(estructura(nuevo))===JSON.stringify(originalDDL),'cambios de estructura')
  const nuevoDatos=leerDatos(exe('pg_restore',['--data-only','--file=-',nuevo]))
  salida.preservacion=comparar(baseOriginal,nuevoDatos,true)
  fase='restauración estricta desde cero'
  const segunda='confirmar_'+randomBytes(10).toString('hex')
  comprobarServidor('postgres')
  sql('CREATE DATABASE '+segunda+' TEMPLATE template0','postgres')
  comprobarServidor(segunda)
  comprobar(sql("select count(*) from pg_class where relnamespace='public'::regnamespace",segunda)==='0','base de prueba vacía')
  exe('pg_restore',[...cfg,'--exit-on-error','--single-transaction','--no-owner','--dbname',segunda,nuevo])
  salida.restauracionEstricta=censo(segunda)
  comprobar(JSON.stringify(salida.restauracionEstricta)===JSON.stringify(salida.primeraValidacion),'comprobación de estructura')
  fase='comprobación independiente'
  const datosFinales=leerDatos(exe('pg_dump',[...cfg,'--data-only','--no-owner','--dbname',segunda]))
  salida.comparacionFinal=comparar(nuevoDatos,datosFinales,false)
  fase='adjuntos'
  const carpeta=join(efimero,'archivos')
  const r=tar?desempaquetar(tar,carpeta):{restaurados:0,existentes:0,omitidos:0}
  const lista=listar(carpeta)
  const archivos=new Map(lista.map(x=>[x.ruta,x.bytes]))
  const metas=JSON.parse(sql("select coalesce(json_agg(json_build_array(ruta,tamano)), '[]'::json) from clinico.adjuntos",segunda))
  comprobar(!r.omitidos&&!r.existentes&&r.restaurados===lista.length&&metas.every(([ruta,bytes])=>archivos.get('adjuntos/'+ruta)===Number(bytes)),'adjuntos incompletos')
  salida.adjuntos={archivos:lista.length,fichas:metas.length}
  fase='comprobación física'
  comprobarServidor(segunda)
  exe('pg_amcheck',[...cfg,'--install-missing','--heapallindexed','--parent-check',segunda])
  salida.amcheck=true
  fase='conservación'
  instCopias()
  fs.copyFileSync(nuevo,destino,fs.constants.COPYFILE_EXCL)
  comprobar(hash(destino)===shaNuevo,'huella final')
  salida.huella=shaNuevo
  salida.correcto=true
}catch(e){
  salida.correcto=false
  salida.fallo=fase
  salida.tipo=e.code||e.name
}finally{
  try{
    validarRuta()
    if(fs.existsSync(pidFile)){
      exe('pg_ctl',['stop','-D',conjunto,'-m','fast','-w','-t','60'])
    }
    comprobar(!fs.existsSync(pidFile),'cierre')
    salida.servidorCerrado=true
    validarRuta()
    fs.rmSync(efimero,{recursive:true,maxRetries:4,retryDelay:200})
    salida.temporalesRetirados=!fs.existsSync(efimero)
    comprobar(salida.temporalesRetirados,"limpieza")
  }catch(e){salida.correcto=false;salida.revisarCierre=true;salida.tipoCierre=e.code||e.name}
  salida.duracionMs=Math.round(performance.now()-inicio)
  console.log(JSON.stringify(salida))
  if(!salida.correcto)process.exitCode=1
}
