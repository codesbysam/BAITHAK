import { AudioLines, MicOff, Mic, Video, PhoneOff, ScreenShare, Ellipsis } from 'lucide-react';

// Four original vector portraits for the sample call. The artwork never requests camera access.
function Face({ skin, shade, hair, smiling = false, glasses = false, beard = false }) {
  return <>
    <path fill={skin} d="M103 91v25l-16 7q29 35 62 0l-16-7V91Z"/>
    <path fill={shade} d="M103 97v14q15 10 30-3V92Z"/>
    <g fill={skin}>
      <ellipse cx="84" cy="77" rx="8" ry="11"/>
      <ellipse cx="152" cy="77" rx="8" ry="11"/>
      <path d="M83 60q0-39 35-39t35 39l-2 20c-1 17-19 31-33 31S86 97 85 80Z"/>
    </g>
    <path d="M81 75l4 4m70-4-4 4M118 69l-3 10q-1 3 6 3" stroke={shade} strokeWidth="2.3" fill="none" strokeLinecap="round"/>
    <path d="M94 62q6-5 14-2m20 0q8-3 14 2" stroke={hair} strokeLinecap="round" strokeWidth="3.2" fill="none"/>
    {smiling ? <path d="M96 72q5-8 11 0m22 0q5-8 11 0" fill="none" stroke="#30222e" strokeWidth="2.8" strokeLinecap="round"/> :
      <g fill="#30222e"><ellipse cx="102" cy="71" rx="2.7" ry="4.2"/><ellipse cx="134" cy="71" rx="2.7" ry="4.2"/></g>}
    <g fill="#eb6374" opacity=".39"><ellipse cx="98" cy="81" rx="6.3" ry="3.1"/><ellipse cx="138" cy="81" rx="6.3" ry="3.1"/></g>
    {beard && <path fill={hair} d="M83 63Q88 89 101 90q17-12 34 0 12-1 18-27l-2 24q-6 27-33 27T85 87Z"/>}
    <path fill="#7e3648" d="M106 88q12 3 24 0c-2 14-21 14-24 0"/>
    <path fill="#fffcf2" d="M107 88q11 2 22 0-6 10-22 0"/>
    {glasses && <g fill="none" stroke="#392d41" strokeWidth="2.4">
      <circle cx="101" cy="72" r="12"/><circle cx="135" cy="72" r="12"/><path d="M113 70q5-4 10 0m-34-1-6-2m64 2 6-2"/>
    </g>}
  </>;
}

function Portrait({ person }) {
  const aria = person === 0;
  const kabir = person === 1;
  const zoya = person === 2;
  const hair = ['#352732','#342937','#592c30','#262437'][person];
  const skin = ['#e79a70','#c88051','#ffbf91','#975538'][person];
  const shade = ['#c97554','#a95c40','#e18b70','#713b2b'][person];
  const shirt = ['#fff2e1','#467f72','#db6686','#7971b9'][person];
  return <svg viewBox="0 0 236 168" className="portrait" aria-hidden="true">
    <g transform={['rotate(-6 118 84)','rotate(4 118 84)','rotate(5 118 84)','rotate(-4 118 84)'][person]}>
      {aria && <>
        <path fill={hair} d="M65 151c-27-24 1-41 1-80C66 3 119 12 125 20c22-10 46 13 47 53 0 34 29 45 4 75Z"/>
        <path d="M80 83q-2 28-13 44m88-54q0 37 16 50" stroke="#583847" strokeWidth="4" strokeLinecap="round" fill="none"/>
      </>}
      {zoya && <>
        <path fill={hair} d="M70 122Q43 27 116 24q79-6 48 104Z"/>
        <circle cx="143" cy="30" r="28" fill={hair}/>
        <path d="M122 25q15-27 36-12" stroke="#814541" fill="none" strokeWidth="4" strokeLinecap="round"/>
      </>}
      <path d="M34 198c3-57 32-75 69-82l15 8 15-8c52 9 66 38 70 82" fill={shirt}/>
      <Face {...{skin, shade, hair}} glasses={kabir || zoya} smiling={aria || person === 3} beard={kabir}/>
      {aria && <>
        <path d="M76 74q5-70 50-51 35-11 36 54-23-8-32-35Q124 66 76 74" fill={hair}/>
        <path d="M89 56q18-4 29-18m22-4q5 15 14 20" stroke="#563847" strokeWidth="3.5" strokeLinecap="round" fill="none"/>
        <g fill="none" stroke="#ffcc61" strokeWidth="3"><ellipse cx="82" cy="90" rx="5" ry="8"/><ellipse cx="154" cy="90" rx="5" ry="8"/></g>
        <path d="M101 113l17 22-21 8-13-24zm34 0-17 22 21 8 13-24z" fill="#e89997"/>
        <path d="M118 135v43" stroke="#e89997" strokeWidth="2"/>
        <g fill="#ab685a"><circle cx="125" cy="144" r="2"/><circle cx="125" cy="158" r="2"/></g>
      </>}
      {kabir && <>
        <path fill={hair} d="M82 74c-1-13-17-35 7-45 8-17 39-19 54-22l-3 8q15-3 20 12l-9 2q21 6 2 45l-6-26q-14 8-51-3Q88 50 82 74"/>
        <path d="M91 35q28 7 50-9" stroke="#503c49" strokeWidth="4" fill="none" strokeLinecap="round"/>
        <path d="M94 119q24 31 48 0" fill="none" stroke="#235d59" strokeWidth="8"/>
        <path d="M77 151h82m-86 12h90" stroke="#90b8a5" strokeWidth="3"/>
      </>}
      {zoya && <>
        <path d="M79 71Q72 17 124 23q37 4 34 50-23-12-31-35-11 25-48 33" fill={hair}/>
        <path d="M73 76q-4-55 45-55t45 55" stroke="#3c314a" strokeWidth="9" fill="none"/>
        <path d="M73 67q1-47 45-47t45 47" stroke="#fff4dc" strokeWidth="5" fill="none"/>
        {[67,151].map(x=><g key={x}><rect x={x} y="63" width="18" height="33" rx="9" fill="#392e45"/><rect x={x+3} y="66" width="12" height="26" rx="6" fill="#fff4dc"/></g>)}
        <path d="M97 115q21 22 42 0l6 10q-27 26-54 0Z" fill="#a94467"/>
        <path d="m68 146 6 23m96-23-6 23" stroke="#b3486a" strokeWidth="3" strokeLinecap="round"/>
      </>}
      {person === 3 && <>
        <g fill={hair}>
          {[[86,52,14],[88,35,16],[104,27,18],[123,25,16],[141,29,17],[153,43,13],[150,56,11],[115,42,15],[98,43,11],[136,44,12]].map(([x,y,r])=><circle key={x} cx={x} cy={y} r={r}/>)}
        </g>
        <path d="M87 34q3-8 12-6m11-12q12-4 14 7m13 7q11-1 12 8" stroke="#423851" strokeWidth="4" fill="none" strokeLinecap="round"/>
        <path d="M118 139Q51 116 88 108l15 2 15 20 15-20 16-2q35 11-31 31" fill="#a9a0df"/>
        <path d="M85 117q18-1 33 20 18-21 35-20" stroke="#5c5399" fill="none" strokeWidth="3"/>
        <path d="M105 136v26m24-26v20" stroke="#fff2ea" strokeWidth="3.4" strokeLinecap="round"/>
      </>}
    </g>
  </svg>;
}

export default function CallArt() {
  return <div className="art-wrap" aria-hidden="true">
    <svg className="petal-lines" viewBox="0 0 70 64" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round">
      <path d="M9 41 5 12M28 45Q36 24 49 13M42 57l22-8"/>
    </svg>
    <div className="call-art">
      <div className="art-grid">
        {['Anya', 'Kabir', 'Zoya', 'Dev'].map((name,i)=><div className={'art-tile tile-'+i} key={name}>
          <Portrait person={i}/>
          <span>{name}</span>
          {i === 0 && <b><AudioLines size={15}/></b>}
          {i === 3 && <b><MicOff size={13}/></b>}
        </div>)}
      </div>
      <div className="art-tools">
        {[Mic, Video, PhoneOff, ScreenShare, Ellipsis].map((Icon,i)=><span key={i}><Icon size={18} strokeWidth={2}/></span>)}
      </div>
    </div>
    <svg className="art-stars" viewBox="0 0 80 75" fill="currentColor"><path d="M27 0q2 28 26 30-24 3-26 31Q23 33 0 30 23 28 27 0M62 37q1 15 16 17-15 1-16 18-3-17-17-18 14-2 17-17"/></svg>
  </div>;
}
