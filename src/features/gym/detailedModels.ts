import * as THREE from 'three';
import type { MachineKind } from './demo';
type V = [number, number, number];
type Material = THREE.MeshStandardMaterial;
export type ModelTools = {
  box:(parent:THREE.Object3D,size:V,pos:V,material?:Material)=>THREE.Mesh;
  tube:(parent:THREE.Object3D,a:V,b:V,radius?:number,material?:Material)=>THREE.Mesh;
  plate:(parent:THREE.Object3D,x:number,y:number,z:number,radius?:number,material?:Material)=>void;
  stack:(parent:THREE.Object3D,x:number,z:number,height?:number)=>void;
  steel:Material; dark:Material; pad:Material; orange:Material;
};

// Recognisable lightweight structures; approximate dimensions, not manufacturer CAD.
export function addDetailedModel(g: THREE.Group, kind: MachineKind, t: ModelTools) {
  const {box,tube,plate,stack,steel,dark,pad,orange}=t;
  const b=(size:V,pos:V,m:Material=steel)=>box(g,size,pos,m);
  const rod=(a:V,z:V,r=.05,m:Material=steel)=>tube(g,a,z,r,m);
  const base=(width=1.2,depth=1.4)=>{
    for(const x of [-width/2,width/2]) b([.13,.12,depth],[x,.08,0],dark);
    b([width,.12,.14],[0,.12,-depth*.35]);
  };
  const tower=(z=-.5,height=1.8)=>{
    stack(g,0,z,height); for(const x of [-.4,.4]) b([.13,height,.17],[x,height/2,z],dark);
    b([.92,.16,.28],[0,height,z],dark); b([.035,.5,.025],[.4,height*.67,z+.095],pad);
    b([.12,.07,.08],[.18,.68,z+.25],orange);
  };
  const seat=(y=.6,z=.25)=>{b([.53,.13,.55],[0,y,z],pad);rod([0,.1,z],[0,y-.06,z],.075);};
  const back=(y=1,z=-.05)=>b([.55,.7,.13],[0,y,z],pad);
  const grips=(y=1.1,z=.5,width=.65)=>{for(const x of [-width,width])rod([x,y,z-.1],[x,y,z+.2],.055,dark);};
  const roller=(y:number,z:number,width=.75)=>rod([-width/2,y,z],[width/2,y,z],.105,pad);
  const screen=(y:number,z:number)=>{b([.42,.3,.1],[0,y,z],dark).rotation.x=-.25;b([.32,.2,.018],[0,y+.015,z+.065],pad).rotation.x=-.25;};
  const footrests=(y:number,z:number)=>{for(const x of [-.3,.3])b([.25,.09,.44],[x,y,z],dark).rotation.x=-.35;};
  const lever=(x:number,y:number,z:number)=>{rod([x,y,-.25],[x,y,z]);plate(g,x,y,-.25,.105,dark);};
  switch(kind) {
    case 'bodyweight':
      b([1.6,.045,1.8],[0,.05,.25],pad);
      for(const x of [-.7,.7]){rod([x,.1,-.65],[x,2.25,-.65],.07,dark);b([.5,.12,.5],[x,.09,-.65],dark);rod([x,1.25,-.65],[x,1.25,.15],.055);}
      rod([-.85,2.25,-.65],[.85,2.25,-.65],.055);grips(1.25,.15,.7);break;
    case 'bike': case 'air-bike': {
      base(.7,1.35);rod([0,.18,-.6],[0,1.05,-.25],.1);rod([0,.2,.5],[0,.85,.25],.1);
      rod([0,.9,.25],[0,.4,-.35],.09);rod([0,.9,.25],[0,1.03,.25],.05);
      b([.38,.11,.36],[0,1.04,.25],dark);rod([0,1,-.25],[0,1.24,-.35],.055);
      rod([-.3,1.25,-.4],[.3,1.25,-.4],.055,dark);screen(1.32,-.48);
      const radius=kind==='air-bike'?.43:.3;plate(g,0,.47,-.42,radius,dark);
      if(kind==='air-bike'){
        for(let i=0;i<12;i++){const a=i*Math.PI/6;rod([.08,.47,-.42],[.08,.47+Math.sin(a)*.39,-.42+Math.cos(a)*.39],.012);}
        for(const x of [-.31,.31])rod([x,.45,-.4],[x,1.25,-.15],.04,dark);
      } else plate(g,.09,.47,-.42,.22,pad);
      rod([-.25,.32,.16],[.25,.32,.16],.035);for(const x of [-.28,.28])b([.17,.055,.22],[x,.32,.16],dark);break;
    }
    case 'elliptical':
      base(.8,1.9);plate(g,0,.42,-.65,.35,dark);plate(g,.08,.42,-.65,.26,pad);
      rod([0,.3,-.65],[0,1.45,-.65],.09);screen(1.55,-.64);
      for(const x of [-.28,.28]){rod([x,.3,-.65],[x,.24,.75],.04);b([.26,.085,.55],[x,.29,.55],dark);rod([x,.35,-.4],[x,1.65,-.55],.035);rod([x,1.65,-.55],[x,1.75,-.75],.05,dark);}break;
    case 'rower':
      base(.7,2.1);b([.15,.13,1.9],[0,.3,.1]);b([.42,.13,.34],[0,.51,.5],dark);
      plate(g,0,.57,-.8,.36,dark);plate(g,.08,.57,-.8,.24,pad);
      rod([0,.64,-.6],[0,.7,-.1],.012,dark);rod([-.23,.7,-.1],[.23,.7,-.1],.045,dark);
      footrests(.38,-.2);rod([0,.75,-.85],[0,1.08,-.75],.04);screen(1.12,-.75);break;
    case 'stairs':
      base(.95,1.8);
      for(let i=0;i<5;i++)b([.82,.16+i*.23,.3],[0,(.16+i*.23)/2, .67-i*.3],dark);
      for(const x of [-.45,.45]){rod([x,.2,.7],[x,1.05,.7],.045);rod([x,1.05,.7],[x,1.85,-.6],.045);rod([x,1.85,-.6],[x,1.3,-.7],.045);}
      rod([0,1.2,-.65],[0,1.9,-.65],.07);screen(1.98,-.65);break;
    case 'ski':
      base(.85,1.1);b([.8,.06,.7],[0,.12,.25],dark);
      for(const x of [-.4,.4])rod([x,.1,-.45],[x,2.2,-.45],.075,dark);
      rod([-.48,2.2,-.45],[.48,2.2,-.45],.07);plate(g,0,.5,-.4,.3,dark);
      for(const x of [-.4,.4]){rod([x,2.15,-.45],[x,1.65,-.2],.012);rod([x,1.65,-.2],[x,1.48,-.2],.055,pad);}
      screen(1.05,-.3);break;
    case 'leg-press': case 'hack-squat': {
      base(1.3,2.1);const hack=kind==='hack-squat';
      for(const x of [-.5,.5]){rod([x,.25,.8],[x,1.8,-.8],.07);rod([x,.1,-.8],[x,1.8,-.8],.06,dark);}
      if(hack){b([.65,.95,.15],[0,1.25,-.24],pad).rotation.x=-.7;roller(1.63,-.4,1.0);b([1.05,.12,.7],[0,.25,.63],dark).rotation.x=-.25;}
      else {seat(.45,.72);back(.78,.88).rotation.x=.45;b([1.05,.12,.85],[0,1.15,-.4],dark).rotation.x=.75;}
      rod([-.9,1.2,-.35],[.9,1.2,-.35],.04);for(const x of [-.8,.8])plate(g,x,1.2,-.35,.3,dark);break;
    }
    case 'hip-thrust':
      base(1.3,1.6);b([1.1,.18,.45],[0,.65,-.45],pad);b([1.0,.12,.65],[0,.2,.6],dark);
      for(const x of [-.5,.5]){rod([x,.1,-.5],[x,.65,-.45],.065);rod([x,.5,-.5],[x,.5,.25],.065);plate(g,x*1.5,.45,.05,.3,dark);}
      roller(.55,.3,1.05);break;
    case 'roman-chair':
      base(.75,1.5);for(const x of [-.27,.27])rod([x,.12,.7],[x,.95,-.3],.06);
      for(const x of [-.2,.2])b([.32,.2,.46],[x,.95,-.27],pad).rotation.x=.5;
      roller(.3,.6,.8);footrests(.13,.72);grips(.85,-.25,.48);break;
    case 'tbar-row':
      base(.9,1.9);rod([0,.12,.8],[0,.75,-.65],.08);b([.52,.14,.65],[0,.85,-.1],pad).rotation.x=.55;
      rod([-.55,.65,-.55],[.55,.65,-.55],.055);for(const x of [-.45,.45])plate(g,x,.6,-.7,.25,dark);
      footrests(.3,.6);grips(.8,-.4,.5);break;
    case 'assisted-pullup':
      base(1.15,1.45);tower(-.55,2.2);
      for(const x of [-.65,.65]){rod([x,.15,-.45],[x,2.35,-.45],.07);rod([x,2.35,-.45],[x,2.35,.2],.06);rod([x,1.35,-.4],[x,1.35,.4],.065,dark);b([.25,.1,.42],[x,.45,.25],dark);}
      rod([-.65,2.35,.2],[.65,2.35,.2],.045);b([.7,.15,.6],[0,.85,.35],pad);break;
    case 'leg-curl':
      base(1.1,1.9);tower(-.75,1.5);b([.62,.16,1.35],[0,.7,.2],pad);
      rod([0,.15,.4],[0,.6,.4],.085);rod([.42,.7,.4],[.42,.35,.85],.065);roller(.43,.87);grips(.75,-.5,.45);break;
    case 'leg-extension':
      base();tower();seat();back();rod([.4,.6,.35],[.4,.28,.8],.06);roller(.28,.8);roller(.65,.55);grips(.7,.2,.4);break;
    case 'hip-abduction': case 'hip-adduction': {
      base(1.5,1.5);tower();seat();back();
      const wide=kind==='hip-adduction';
      for(const side of [-1,1]){const x=side*(wide?.65:.33);rod([0,.4,.2],[x,.4,.7],.055);b([.13,.34,.35],[x,.6,.62],pad);b([.28,.09,.36],[x,.28,.8],dark);}
      grips(.65,.15,.5);break;
    }
    case 'calf':
      base();tower(-.55,1.3);seat(.6,.45);roller(.9,.5,.9);rod([.5,.9,-.4],[.5,.9,.5],.06);b([.9,.14,.3],[0,.2,.85],dark);break;
    case 'preacher':
      base();tower(-.55,1.4);seat(.55,.55);b([.9,.13,.6],[0,1,.12],pad).rotation.x=-.5;
      rod([-.35,.85,-.1],[.35,.85,-.1],.045);for(const x of [-.35,.35])rod([x,.85,-.1],[x,1.12,-.2],.04,dark);break;
    case 'chest-press': case 'pec-deck': case 'rear-delt': case 'shoulder-press':
    case 'lateral-raise': case 'chest-row': case 'triceps': case 'ab': {
      base(1.25,1.4);tower(-.55,kind==='pec-deck'||kind==='rear-delt'?2:1.8);seat();
      back(kind==='chest-row'?1.1:1,kind==='chest-row'?.5:-.05);
      for(const side of [-1,1]) {
        const x=side*.65;
        if(kind==='pec-deck'||kind==='rear-delt'){
          const end=side*(kind==='rear-delt'?.92:.43);
          rod([x,1.85,-.45],[end,1.85,.4],.05);rod([end,1.85,.4],[end,1.1,.4],.045);
          if(kind==='pec-deck')b([.16,.42,.16],[end,1.3,.4],pad);
          else rod([end,1.3,.4],[end,1.3,.65],.05,dark);
        } else if(kind==='shoulder-press') {rod([x,1.8,-.45],[x,1.55,.4],.06);rod([x,1.55,.4],[side*.4,1.55,.4],.05,dark);}
        else if(kind==='lateral-raise'){lever(x,1.25,.3);b([.24,.13,.4],[x,1.05,.28],pad);}
        else if(kind==='triceps'){lever(side*.43,.8,.5);rod([side*.43,.8,.5],[side*.43,1,.5],.05,dark);}
        else if(kind==='ab'){rod([side*.4,1.55,-.4],[side*.4,1.25,.55],.055);roller(1.25,.55,.65);}
        else {lever(x,1.15,.55);rod([x,1.15,.55],[x,1.42,.55],.05,dark);}
      }
      break;
    }
    default:return false;
  }
  return true;
}
