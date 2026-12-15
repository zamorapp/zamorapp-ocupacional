// Ilustraciones vectoriales propias. Sin recursos remotos ni fuentes externas
// para que se vean igual en la copia sin red y en la hoja impresa.
const tinta = "#123656", azul = "#235678", verde = "#007970", agua = "#15b5a1";
const piel = "#c9794f", pielLuz = "#eda475", naranja = "#e75e1b", oro = "#ffb44b";

function Cabeza({ x, y, casco = false, coleta = false }: { x: number; y: number; casco?: boolean; coleta?: boolean }) {
  return <g transform={`translate(${x} ${y})`}>
    <path fill={piel} d="M-9 5h12v17h-14z" />
    <path fill={pielLuz} d="M-11-6Q-6-17 9-10L11 0l3 5h-3l-1 8Q1 17-6 9L-11 5Z" />
    <path fill={tinta} d="M-10 10Q-22-5-10-13T12-8Q8-4-2-4l-1 8-5 2z" />
    <circle cx="-5" cy="4" r="3" fill={pielLuz} />
    <circle cx="7" cy="1" r="1.3" fill={tinta} />
    {coleta && <path fill={tinta} d="M-12-7Q-26-15-29 1t-9 21q25 0 22-17l4-5z" />}
    {casco && <>
      <path fill={oro} d="M-17-5Q-16-21 0-21T14-6Z" />
      <path fill="none" stroke={naranja} strokeWidth="4" d="M-16-5H18M-5-21v10" />
      <path d="M-3 0h16l-2 5H2Z" fill="#b0eff3" stroke={azul} strokeWidth="1.5" />
    </>}
  </g>;
}

function Pie({ x, y }: { x: number; y: number }) {
  return <path transform={`translate(${x} ${y})`} d="M-9-10H6l3 4 12 2 1 5H-9Z" fill={tinta} />;
}

function Oficina() {
  return <>
    <path d="M70 186h70m-34-47v46m-25-48L66 77" stroke={azul} strokeWidth="8" />
    <path d="M70 76l9 44m1 19h67" stroke={tinta} strokeWidth="13" />
    <circle cx="71" cy="194" r="6" fill={tinta} /><circle cx="139" cy="194" r="6" fill={tinta} />
    <path d="M113 128h57l12 58" fill="none" stroke={azul} strokeWidth="15" /><Pie x={182} y={199} />
    <path d="M100 127h56l2 60" stroke={tinta} strokeWidth="19" fill="none" /><Pie x={158} y={199} />
    <Cabeza x={104} y={41} coleta />
    <path d="M93 57Q67 65 86 127h39l-1-17-6-41-11-12Z" fill={verde} />
    <path d="M100 70l7 29h50" fill="none" stroke={pielLuz} strokeWidth="10" />
    <path d="M99 70l6 21" stroke={agua} strokeWidth="18" />
    <path d="M152 99l12 3" stroke={pielLuz} strokeWidth="9" />
    <path d="M145 106h42m39 0h28m-17-20v16" stroke={tinta} strokeWidth="5" />
    <path d="M223 36h12l5 52h-13z" fill={azul} />
    <path d="M122 42H218" stroke={verde} strokeDasharray="4 4" strokeWidth="1.8" />
    <path d="M248 114v83" stroke={azul} strokeWidth="9" />
    <rect x="133" y="108" width="143" height="9" rx="3" fill={naranja} />
  </>;
}

function Caja({ x, y, ancho }: { x: number; y: number; ancho: number }) {
  return <g transform={`translate(${x} ${y})`}>
    <rect width={ancho} height={ancho * .73} rx="2" fill="#e79641" />
    <path fill="#ffcd7b" d={`M0 0h${ancho*.72}v${ancho*.73}H0Z`} />
    <rect x={ancho*.27} width={ancho*.19} height={ancho*.28} fill="#fff2d4" />
  </g>;
}

function DePie({ taller, almacen }: { taller: boolean; almacen: boolean }) {
  const andando = !taller && !almacen;
  return <>
    {taller && <>
      <path d="M176 110v86m84-86v86" stroke={azul} strokeWidth="9" />
      <rect x="158" y="104" width="117" height="10" rx="3" fill={tinta} />
      <path d="M178 114h77v33h-77z" fill="#6ca6b1" /><path d="M207 124h20" stroke="white" strokeWidth="4"/>
      <path d="M180 102V85h37v17" fill={azul} />
      <path d="M190 84v-7h12v7" fill={oro} />
      <path d="M240 82v-47m-4 6 4-6 4 6m-8 35 4 6 4-6" fill="none" stroke={verde} strokeWidth="3" />
    </>}
    {almacen && <>
      <path d="M224 193V55m56 0v138M224 104h56m-56 48h56" fill="none" stroke="#7196ab" strokeWidth="5" />
      <Caja x={230} y={72} ancho={40}/><Caja x={236} y={125} ancho={33}/>
      <path d="M185 176h74l-9-9m9 9-9 9" stroke={verde} strokeWidth="4" fill="none" />
    </>}
    {andando && <>
      <circle cx="232" cy="64" r="31" fill="#fff" stroke={verde} strokeWidth="5"/>
      <path d="M232 45v19l13 7" stroke={tinta} strokeWidth="4" fill="none" />
      <path d="M171 145h78l-8-7m8 7-8 7M45 66h26m-15 14h23" stroke={verde} strokeWidth="3" fill="none" />
    </>}
    <path d={andando ? "M121 111l31 31 18 47" : "M124 112l7 36 8 42"} stroke={azul} strokeWidth="18" fill="none" />
    <Pie x={andando ? 170 : 139} y={199}/>
    <path d={andando ? "M114 111l-10 39-31 34" : "M111 110l-3 39-11 41"} stroke={tinta} strokeWidth="19" fill="none" />
    <Pie x={andando ? 71 : 97} y={andando ? 194 : 199}/>
    <Cabeza x={124} y={32} casco={!andando} />
    <path d="M111 49Q98 55 100 83l-4 34h44l-4-51-7-17z" fill={andando ? verde : azul} />
    {!andando && <>
      <path d="M107 52l5 35h26m-38 12h39" stroke={oro} strokeWidth="7" fill="none" />
      <path d="M129 54l3 31" stroke={oro} strokeWidth="6" />
    </>}
    {almacen && <Caja x={136} y={61} ancho={56}/>}
    <path d={andando ? "M111 61l-6 29-28 13" : almacen ? "M114 63l5 37 39 5" : "M117 63l4 22 49-2"} stroke={pielLuz} strokeWidth="10" fill="none" />
    {almacen && <path d="M152 105h17l4-5" stroke={pielLuz} strokeWidth="8" fill="none" />}
    <path d={andando ? "M111 62l-4 20" : almacen ? "M114 63l3 28" : "M116 62l4 18"} stroke={andando ? agua : "#327597"} strokeWidth="17" />
    {andando && <path d="M137 73l11 10 22-12" stroke={pielLuz} strokeWidth="9" fill="none" />}
    {taller && <><path d="M163 82h29" stroke={tinta} strokeWidth="6"/><path d="M160 82h14" stroke={naranja} strokeWidth="11" /></>}
  </>;
}

const puntos: Record<string, number[][]> = {
  "postura-oficina": [[273, 31, 235, 40], [49, 110, 106, 100], [212, 158, 178, 192]],
  "postura-taller": [[275, 57, 243, 57], [62, 75, 127, 83], [50, 167, 96, 189]],
  "postura-almacen": [[259, 28, 234, 68], [57, 102, 143, 92], [207, 143, 207, 176]],
  "postura-general": [[50, 119, 83, 103], [281, 35, 252, 46], [269, 155, 249, 145]],
};
const descripciones: Record<string, string> = {
  "postura-oficina": "Pies en el suelo, respaldo en la cintura, brazos cerca y pantalla al frente.",
  "postura-taller": "Montaje ligero en banco regulable con la herramienta próxima y la muñeca alineada.",
  "postura-almacen": "Caja cerca del cuerpo, por debajo de los ojos, y camino libre hacia el estante.",
  "postura-general": "Cambio de actividad con una caminata breve por una zona despejada.",
};

export function EscenaPostura({ clave, mini = false }: { clave: string; mini?: boolean }) {
  return <svg viewBox="0 0 320 216" role="img" aria-label={descripciones[clave]} strokeLinecap="round" strokeLinejoin="round"
    className={mini ? "h-32 w-full rounded-lg bg-[#edf7f5]" : "w-full max-w-[320px] rounded-xl bg-[#edf7f5]"}>
    <path fill="#d7efea" d="M27 162C14 86 80 12 149 21S307 37 290 130Q279 188 171 196T27 162Z"/>
    <path stroke="#9ebebe" strokeWidth="2" d="M25 200h270" />
    {clave === "postura-oficina" ? <Oficina /> : <DePie taller={clave === "postura-taller"} almacen={clave === "postura-almacen"} />}
    {!mini && puntos[clave]?.map(([x,y,a,b], i) => <g key={i}>
      <path d={`M${x} ${y}L${a} ${b}`} stroke={tinta} strokeWidth="1.5" strokeDasharray="3 3" />
      <circle cx={a} cy={b} r="4" fill={naranja} stroke="white" strokeWidth="1.5"/>
      <circle cx={x} cy={y} r="13" fill={tinta} stroke="white" strokeWidth="2"/>
      <text x={x} y={y+5} fill="white" fontSize="15" fontWeight="800" textAnchor="middle">{i+1}</text>
    </g>)}
  </svg>;
}
