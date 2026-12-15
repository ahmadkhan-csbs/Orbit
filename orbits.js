// Mean elements and rates per Julian century, JPL approximate positions, Table 1.
// Angles in degrees, distances in au. Earth uses the Earth–Moon barycenter.
const ephemeris=(()=>{
const elements=[
[.38709927,.20563593,7.00497902,252.25032350,77.45779628,48.33076593,.00000037,.00001906,-.00594749,149472.67411175,.16047689,-.12534081],
[.72333566,.00677672,3.39467605,181.97909950,131.60246718,76.67984255,.00000390,-.00004107,-.00078890,58517.81538729,.00268329,-.27769418],
[1.00000261,.01671123,-.00001531,100.46457166,102.93768193,0,.00000562,-.00004392,-.01294668,35999.37244981,.32327364,0],
[1.52371034,.09339410,1.84969142,-4.55343205,-23.94362959,49.55953891,.00001847,.00007882,-.00813131,19140.30268499,.44441088,-.29257343],
[5.202887,.04838624,1.30439695,34.39644051,14.72847983,100.47390909,-.00011607,-.00013253,-.00183714,3034.74612775,.21252668,.20469106],
[9.53667594,.05386179,2.48599187,49.95424423,92.59887831,113.66242448,-.00125060,-.00050991,.00193609,1222.49362201,-.41897216,-.28867794],
[19.18916464,.04725744,.77263783,313.23810451,170.95427630,74.01692503,-.00196176,-.00004397,-.00242939,428.48202785,.40805281,.04240589],
[30.06992276,.00859048,1.77004347,-55.12002969,44.96476227,131.78422574,.00026291,.00005105,.00035372,218.45945325,-.32241464,-.00508664]
];
const AU=149597870.7, rad=Math.PI/180;
function position(i,ms){
 const t=(ms-946728000000)/3155760000000;
 const [a,e,inc,L,p,node]=elements[i].slice(0,6).map((x,k)=>x+t*elements[i][k+6]);
 const M=((L-p)%360)*rad;
 let E=M;
 for(let j=0;j<7;j++) E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
 const X=a*(Math.cos(E)-e),Y=a*Math.sqrt(1-e*e)*Math.sin(E);
 const w=(p-node)*rad,n=node*rad;
 const r=X*Math.cos(w)-Y*Math.sin(w), q=X*Math.sin(w)+Y*Math.cos(w),s=q*Math.cos(inc*rad);
 return [r*Math.cos(n)-s*Math.sin(n), r*Math.sin(n)+s*Math.cos(n),q*Math.sin(inc*rad)];
}
function read(i,ms=Date.now()){
 const pos=position(i,ms), earth=position(2,ms), before=position(i,ms-30000);
 const dist=(v,w)=>Math.hypot(...v.map((x,k)=>x-w[k]))*AU;
 const solar=Math.hypot(...pos)*AU;
 return {angle:Math.atan2(pos[1],pos[0]),solar,light:solar/299792.458,earth:dist(pos,earth),speed:dist(position(i,ms+30000),before)/60};
}
return {read,position};
})();
