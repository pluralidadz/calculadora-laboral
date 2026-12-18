/* Motor de cálculo laboral de Colombia. Funciones puras: reciben los datos (D) y las respuestas (o).
   Ninguna cifra anual vive aquí: todas salen de data.json según la fecha. */
var PZMotor=(function(){
'use strict';
var EPS=1e-9;
function vig(lista,fecha){var r=null;lista.forEach(function(x){if(x.desde<=fecha)r=x;});return r||lista[0];}
function previo(lista,x){var i=lista.indexOf(x);return i>0?lista[i-1]:x;}
/* tramos con "max" (hasta X inclusive), "min" (desde X inclusive) o "mas" (más de X) */
function tramo(tabla,x){
  if('max' in tabla[0]){for(var i=0;i<tabla.length;i++)if(tabla[i].max===null||x<=tabla[i].max+EPS)return tabla[i];return tabla[tabla.length-1];}
  var r=tabla[0];tabla.forEach(function(t){if('mas' in t?x>t.mas+EPS:x>=t.min-EPS)r=t;});return r;
}
function reglas(D,f){
  return{fecha:f,smmlv:vig(D.smmlv,f),auxilio:vig(D.auxilio,f),uvt:vig(D.uvt,f),jornada:vig(D.jornada,f),dominical:vig(D.dominical,f),
    salud:vig(D.salud,f),pension:vig(D.pension,f),solidaridad:vig(D.solidaridad,f),exoneracion:vig(D.exoneracion,f),retencion:vig(D.retencion,f)};
}
function pct(t){return (Math.round(t*100000)/1000).toString().replace('.',',')+' %';}
function fila(k,l,v,d,n){return{k:k,l:l,v:v,d:d||'',n:n||''};}
function suma(a){return a.reduce(function(s,x){return s+x.v;},0);}

function solidaridad(D,R,ibc,transicion){
  var t=R.solidaridad;if(t.transicion_usa_anterior&&transicion)t=previo(D.solidaridad,t);
  var q=tramo(t.tramos,ibc/R.smmlv.v);return{t:q.t,v:ibc*q.t,norma:t.norma};
}
/* Retención, procedimiento 1. Topes anuales repartidos por mes. */
function retencion(R,ingreso,aportes,o){
  var r=R.retencion,U=R.uvt.v;o=o||{};
  var neto=Math.max(ingreso-aportes,0),ded=0;
  if(o.dependientes)ded+=Math.min(ingreso*r.dependientes,r.dependientes_tope*U);
  ded+=Math.min(o.vivienda||0,r.vivienda_tope*U)+Math.min(o.prepagada||0,r.prepagada_tope*U);
  var ex=Math.min(Math.max(neto-ded,0)*r.exenta,r.exenta_tope_anual/12*U);
  var alivio=Math.min(ded+ex,neto*r.limite,r.limite_tope_anual/12*U);
  var base=Math.max(neto-alivio,0),b=base/U,q=r.tabla[0];
  r.tabla.forEach(function(t){if(b>t.min)q=t;});
  return{base:base,v:Math.round(((b-q.min)*q.t+q.mas_uvt)*U/1000)*1000,t:q.t};
}

var HORAS=[
  ['hed','Extra diurna',function(r,d){return 1+r.extra_diurna;}],
  ['hen','Extra nocturna',function(r,d){return 1+r.extra_nocturna;}],
  ['rn','Recargo nocturno',function(r,d){return r.nocturno;}],
  ['dd','Domingo o festivo, de día',function(r,d){return 1+d;}],
  ['dn','Domingo o festivo, de noche',function(r,d){return 1+d+r.nocturno;}],
  ['edd','Extra diurna en domingo o festivo',function(r,d){return 1+d+r.extra_diurna;}],
  ['edn','Extra nocturna en domingo o festivo',function(r,d){return 1+d+r.extra_nocturna;}]
];

function salario(D,o){
  var R=reglas(D,o.fecha),S=R.smmlv.v,mas=[],menos=[],av=[];
  var hora=o.sueldo/R.jornada.divisor,ext=0;
  mas.push(fila('sueldo',o.integral?'Salario integral':'Sueldo',o.sueldo));
  if(!o.integral)HORAS.forEach(function(h){
    var n=(o.horas||{})[h[0]]||0;if(!n)return;var f=h[2](D.recargos,R.dominical.v),v=hora*n*f;ext+=v;
    mas.push(fila(h[0],h[1],v,n.toString().replace('.',',')+' h × $hora × '+pct(f),h[0]==='hed'||h[0]==='hen'?'CST, art. 168':'Ley 2466 de 2025'));
  });
  var dev=o.sueldo+ext,tieneAux=!!o.auxilio&&!o.integral&&dev<=R.auxilio.tope*S+EPS;
  if(tieneAux)mas.push(fila('auxilio','Auxilio de transporte',R.auxilio.v,'No es salario: no paga salud ni pensión',R.auxilio.norma));
  if(o.auxilio&&!tieneAux&&!o.integral)av.push('Con ese ingreso no hay auxilio de transporte: solo aplica hasta '+R.auxilio.tope+' salarios mínimos.');
  var ibc=Math.min(o.integral?dev*D.topes.integral_base:dev,D.topes.ibc*S);
  var ts=tramo(R.salud.trabajador,ibc/S).t,sal=ibc*ts,pen=ibc*R.pension.trabajador,fsp=solidaridad(D,R,ibc,o.transicion);
  menos.push(fila('salud','Salud',sal,pct(ts)+' de $ibc',R.salud.norma));
  menos.push(fila('pension','Pensión',pen,pct(R.pension.trabajador)+' de $ibc',R.pension.norma));
  if(fsp.v)menos.push(fila('fsp','Fondo de Solidaridad Pensional',fsp.v,pct(fsp.t)+' de $ibc',fsp.norma));
  var rt=retencion(R,dev,sal+pen+fsp.v,o);
  if(rt.v)menos.push(fila('retencion','Retención en la fuente (estimada)',rt.v,'Procedimiento 1 sobre una base de $base',R.retencion.norma));
  if(o.sueldo<S-0.5)av.push('El sueldo está por debajo del mínimo. Solo es legal si la jornada es menor a la máxima y se paga en proporción.');
  if(o.integral&&o.sueldo<D.topes.integral_min*S-0.5)av.push('El salario integral no puede ser menor a '+D.topes.integral_min+' salarios mínimos.');
  return{mas:mas,menos:menos,ibc:ibc,hora:hora,base:rt.base,devengado:suma(mas),descuentos:suma(menos),total:suma(mas)-suma(menos),avisos:av,R:R,usaUvt:rt.v>0};
}

function semanas(d){return d<=7?1:d<=14?2:d<=21?3:4;}

function costo(D,o){
  var R=reglas(D,o.fecha),S=R.smmlv.v,P=D.parafiscales,av=[],pago=[],ap=[],pr=[],pd=o.porDias;
  var sueldo=pd?pd.dias*pd.pago:o.sueldo,vari=o.variable||0,dev=sueldo+vari;
  var parcial=!!pd&&pd.dias<30&&dev<S;
  var aux=(o.auxilio&&!o.integral&&dev<=R.auxilio.tope*S+EPS)?(pd?R.auxilio.v/30*Math.min(pd.dias,30):R.auxilio.v):0;
  pago.push(fila('sueldo',o.integral?'Salario integral':'Sueldo',sueldo,pd?pd.dias+' días al mes':''));
  if(vari)pago.push(fila('variable','Comisiones, extras y recargos',vari));
  if(aux)pago.push(fila('auxilio','Auxilio de transporte',aux,pd?'Proporcional a los días trabajados':'',R.auxilio.norma));
  var arl=D.arl[o.arl||0],trab,ibc;
  if(parcial){
    var w=semanas(pd.dias);ibc=S/4*w;
    ap.push(fila('pension','Pensión',ibc*R.pension.empleador,pct(R.pension.empleador)+' de $ibc ('+w+(w>1?' semanas':' semana')+')','Decreto 2616 de 2013'));
    ap.push(fila('arl','Riesgos laborales (ARL), clase '+arl.clase,S*arl.t,pct(arl.t)+' de un salario mínimo completo','Decreto 2616 de 2013'));
    ap.push(fila('caja','Caja de compensación',ibc*P.caja,pct(P.caja)+' de $ibc','Decreto 2616 de 2013'));
    trab=ibc*R.pension.trabajador;
    av.push('Trabajo por días: se cotiza por semanas y sin salud, siempre que la persona tenga régimen subsidiado o sea beneficiaria. Si no, hay que afiliarla al sistema completo.');
  }else{
    var bruto=o.integral?dev*D.topes.integral_base:dev;
    ibc=Math.max(Math.min(bruto,D.topes.ibc*S),S);var nom=Math.max(bruto,S),e=R.exoneracion,m=dev/S;
    var puede=o.tipo==='empresa'||o.tipo==='natural2',ex=puede&&(e.incluye_tope?m<=e.tope+EPS:m<e.tope-EPS);
    var propio=Math.min(bruto,ibc),ts=tramo(R.salud.trabajador,ibc/S).t;
    trab=propio*(ts+R.pension.trabajador)+solidaridad(D,R,ibc,o.transicion).v;
    var faltante=(ibc-propio)*(ts+R.pension.trabajador);
    if(!ex){
      if(puede&&e.excedente){
        var xs=Math.max(ibc-e.tope*S,0),xn=Math.max(nom-e.tope*S,0),q=e.excedente;
        ap.push(fila('salud','Salud',xs*q.salud,pct(q.salud)+' de lo que pasa de '+e.tope+' mínimos',e.norma));
        ap.push(fila('sena','SENA',xn*q.sena,pct(q.sena)+' de lo que pasa de '+e.tope+' mínimos',e.norma));
        ap.push(fila('icbf','ICBF',xn*q.icbf,pct(q.icbf)+' de lo que pasa de '+e.tope+' mínimos',e.norma));
      }else{
        ap.push(fila('salud','Salud',ibc*R.salud.empleador,pct(R.salud.empleador)+' de $ibc',R.salud.norma));
        if(o.tipo!=='hogar'){
          ap.push(fila('sena','SENA',nom*P.sena,pct(P.sena)+' de la nómina','Ley 21 de 1982'));
          ap.push(fila('icbf','ICBF',nom*P.icbf,pct(P.icbf)+' de la nómina','Ley 89 de 1988'));
        }
      }
    }else av.push('Este empleador no paga salud, SENA ni ICBF por este trabajador: está exonerado porque gana menos de '+e.tope+' salarios mínimos.');
    ap.push(fila('pension','Pensión',ibc*R.pension.empleador,pct(R.pension.empleador)+' de $ibc',R.pension.norma));
    ap.push(fila('arl','Riesgos laborales (ARL), clase '+arl.clase,ibc*arl.t,pct(arl.t)+' de $ibc','Decreto 1072 de 2015'));
    ap.push(fila('caja','Caja de compensación',nom*P.caja,pct(P.caja)+' de la nómina','Ley 21 de 1982'));
    if(faltante>0.5){ap.push(fila('ajuste','Ajuste al mínimo de cotización',faltante,'Salud y pensión se pagan sobre un mínimo completo'));}
    if(dev<S-0.5)av.push('El sueldo está por debajo del mínimo. Solo es legal si la jornada es menor a la máxima y se paga en proporción.');
  }
  if(pd&&pd.pago<S/30-0.5)av.push('El pago por día está por debajo del salario mínimo diario.');
  if(o.integral&&o.sueldo<D.topes.integral_min*S-0.5)av.push('El salario integral no puede ser menor a '+D.topes.integral_min+' salarios mínimos.');
  var b=dev+aux;
  if(!o.integral){
    pr.push(fila('cesantias','Cesantías',b/12,'$bp ÷ 12','CST, art. 249'));
    pr.push(fila('intereses','Intereses de cesantías',b/12*D.topes.intereses_cesantias,pct(D.topes.intereses_cesantias)+' al año sobre las cesantías','Ley 52 de 1975'));
    pr.push(fila('prima','Prima de servicios',b/12,'$bp ÷ 12','CST, art. 306'));
  }
  pr.push(fila('vacaciones','Vacaciones',sueldo/24,'Sueldo ÷ 24 (15 días hábiles por año)','CST, art. 186'));
  var tot=suma(pago)+suma(ap)+suma(pr);
  return{pago:pago,aportes:ap,prestaciones:pr,ibc:ibc,bp:b,trabajador:trab,total:tot,caja:suma(pago)+suma(ap),factor:sueldo?tot/sueldo:0,avisos:av,R:R,usaUvt:false};
}

function contratista(D,o){
  var R=reglas(D,o.fecha),S=R.smmlv.v,H=o.honorarios,menos=[],av=[],mas=[fila('honorarios','Honorarios sin IVA',H)];
  var ibc=0,ap=0,arl=D.arl[o.arl||0];
  if(H<S-0.5)av.push('Con ingresos menores a un salario mínimo no es obligatorio cotizar como contratista. Puedes hacerlo de forma voluntaria o por semanas.');
  else{
    ibc=Math.min(Math.max(H*D.topes.contratista_base,S),D.topes.ibc*S);
    var ts=tramo(R.salud.independiente,ibc/S).t,f=solidaridad(D,R,ibc,o.transicion);
    menos.push(fila('salud','Salud',ibc*ts,pct(ts)+' de $ibc',R.salud.norma));
    menos.push(fila('pension','Pensión',ibc*R.pension.independiente,pct(R.pension.independiente)+' de $ibc',R.pension.norma));
    if((o.arl||0)<3)menos.push(fila('arl','Riesgos laborales (ARL), clase '+arl.clase,ibc*arl.t,pct(arl.t)+' de $ibc','Decreto 1072 de 2015'));
    else av.push('En riesgo '+arl.clase+' la ARL la paga el contratante, no tú.');
    if(f.v)menos.push(fila('fsp','Fondo de Solidaridad Pensional',f.v,pct(f.t)+' de $ibc',f.norma));
    ap=suma(menos);
    if(H*D.topes.contratista_base<S)av.push('El 40 % de tus honorarios es menos que un salario mínimo, así que cotizas sobre un mínimo completo.');
  }
  var rt=0,base=0,usa=false;
  if(o.modo==='tabla'){var r=retencion(R,H,ap,o);rt=r.v;base=r.base;usa=rt>0;
    if(rt)menos.push(fila('retencion','Retención en la fuente (estimada)',rt,'Tabla de rentas de trabajo sobre $base',R.retencion.norma));}
  else if(o.modo){base=Math.max(H-ap,0);rt=Math.round(base*o.modo/1000)*1000;
    if(rt)menos.push(fila('retencion','Retención en la fuente (estimada)',rt,pct(o.modo)+' de $base','Estatuto Tributario, art. 392'));}
  return{mas:mas,menos:menos,ibc:ibc,base:base,devengado:H,descuentos:suma(menos),total:H-suma(menos),avisos:av,R:R,usaUvt:usa};
}

/* ── fechas: año de 360 días, ambos extremos incluidos ── */
function part(s){var a=s.split('-');return[+a[0],+a[1],+a[2]];}
function iso(y,m,d){return y+'-'+(m<10?'0':'')+m+'-'+(d<10?'0':'')+d;}
function ultimo(y,m){return new Date(Date.UTC(y,m,0)).getUTCDate();}
function dias360(a,b){
  if(a>b)return 0;var p=part(a),q=part(b),d1=Math.min(p[2],30),d2=q[2]>=ultimo(q[0],q[1])?30:q[2];
  return Math.max((q[0]-p[0])*360+(q[1]-p[1])*30+(d2-d1)+1,0);
}
function siguiente(s){var p=part(s),d=new Date(Date.UTC(p[0],p[1]-1,p[2]+1));return d.toISOString().slice(0,10);}
function mayor(a,b){return a>b?a:b;}

function liquidacion(D,o){
  var R=reglas(D,o.retiro),S=R.smmlv.v,y=part(o.retiro)[0],filas=[],desc=[],av=[],pd=o.porDias;
  var sueldo=pd?pd.dias*pd.pago:o.sueldo,com=o.comisiones||0,ext=o.extras||0,sal=sueldo+com+ext;
  function auxDe(reg,s){if(!o.auxilio||o.integral||s>reg.auxilio.tope*reg.smmlv.v+EPS)return 0;return pd?reg.auxilio.v/30*Math.min(pd.dias,30):reg.auxilio.v;}
  var aux=auxDe(R,sal),base=sal+aux,total=dias360(o.inicio,o.retiro);
  var RA=reglas(D,iso(y-1,12,31)),sAnt=o.sueldoAnt||(Math.abs(sueldo-S)<1?RA.smmlv.v:sueldo),salAnt=sAnt+com+ext,baseAnt=salAnt+auxDe(RA,salAnt);
  var i12=D.topes.intereses_cesantias;

  if(o.diasSinPagar){
    var ds=o.diasSinPagar,vs=(sueldo+aux)/30*ds;
    filas.push(fila('pendiente','Salario pendiente',vs,ds+' días × $dia'+(aux?' (con auxilio)':''),'CST, art. 57'));
    var ib=Math.min(o.integral?sueldo*D.topes.integral_base:sueldo,D.topes.ibc*S),t=tramo(R.salud.trabajador,ib/S).t+R.pension.trabajador;
    if(pd&&sal<S)t=R.pension.trabajador;
    desc.push(fila('aportes',pd&&sal<S?'Pensión sobre el salario pendiente':'Salud y pensión sobre el salario pendiente',ib/30*ds*t,pct(t)+' del salario, sin auxilio',R.salud.norma));
  }
  if(!o.integral){
    if(o.inicio<iso(y,1,1)&&(o.cesantias==='todo'||o.cesantias==='solo')){
      var da=dias360(mayor(o.inicio,iso(y-1,1,1)),iso(y-1,12,31)),ca=baseAnt*da/360;
      filas.push(fila('ces_ant','Cesantías de '+(y-1),ca,'$ant × '+da+' días ÷ 360','CST, art. 249'));
      if(o.cesantias==='todo')filas.push(fila('int_ant','Intereses de cesantías de '+(y-1),ca*da*i12/360,'Cesantías × '+da+' días × 12 % ÷ 360','Ley 52 de 1975'));
    }
    var dc=dias360(mayor(o.inicio,iso(y,1,1)),o.retiro),c=base*dc/360;
    filas.push(fila('cesantias','Cesantías de '+y,c,'$bp × '+dc+' días ÷ 360','CST, art. 249'));
    filas.push(fila('intereses','Intereses de cesantías',c*dc*i12/360,'Cesantías × '+dc+' días × 12 % ÷ 360','Ley 52 de 1975'));
    var sem1=o.retiro<iso(y,7,1),ini=sem1?iso(y,1,1):iso(y,7,1);
    if(o.prima==='debe_anterior'&&o.inicio<ini){
      var fi=sem1?iso(y-1,12,31):iso(y,6,30),ii=sem1?iso(y-1,7,1):iso(y,1,1),dp=dias360(mayor(o.inicio,ii),fi),bb=sem1?baseAnt:base;
      filas.push(fila('prima_ant','Prima del semestre anterior',bb*dp/360,(sem1?'$ant':'$bp')+' × '+dp+' días ÷ 360','CST, art. 306'));
    }
    if(o.prima!=='pagada'){
      var dq=dias360(mayor(o.inicio,ini),o.retiro);
      filas.push(fila('prima','Prima de servicios',base*dq/360,'$bp × '+dq+' días ÷ 360','CST, art. 306'));
    }
  }
  var vd=total*15/360,vp=Math.max(vd-(o.vacTomadas||0),0);
  filas.push(fila('vacaciones','Vacaciones sin disfrutar',(sueldo+com)/30*vp,(Math.round(vp*100)/100).toString().replace('.',',')+' días × $dv','CST, art. 189'));
  if((o.vacTomadas||0)>vd+0.01)av.push('Marcaste más vacaciones disfrutadas ('+o.vacTomadas+') que las causadas ('+Math.floor(vd)+'). Revisa ese dato.');

  if(o.motivo==='sin_justa'||o.motivo==='culpa_empleador'){
    var dd=0,det='';
    if(o.tipo==='indefinido'){
      var alto=sal>=D.topes.indemnizacion_alto*S-EPS,p1=alto?20:30,p2=alto?15:20;
      dd=p1+(total>360?(total-360)/360*p2:0);
      det=p1+' días por el primer año'+(total>360?' y '+p2+' por cada año adicional':'')+': '+(Math.round(dd*100)/100).toString().replace('.',',')+' días × $ds';
    }else if(o.finContrato&&o.finContrato>o.retiro){
      dd=dias360(siguiente(o.retiro),o.finContrato);if(o.tipo==='obra')dd=Math.max(dd,15);
      det=dd+' días que faltaban × $ds';
    }else if(o.tipo==='obra'){dd=15;det='Mínimo legal de 15 días × $ds';}
    else av.push('Para la indemnización, escribe la fecha en que vencía el contrato.');
    if(dd)filas.push(fila('indemnizacion','Indemnización',sal/30*dd,det,'CST, art. 64'));
    if(dd&&sal>204*R.uvt.v)av.push('A la indemnización le pueden descontar 20 % de retención en la fuente (Estatuto Tributario, art. 401-3). No está restada aquí.');
  }
  if(!pd&&sueldo<S-0.5)av.push('El sueldo está por debajo del mínimo vigente en la fecha de retiro. Solo es legal si la jornada es menor a la máxima.');
  if(o.integral&&o.sueldo<D.topes.integral_min*S-0.5)av.push('El salario integral no puede ser menor a '+D.topes.integral_min+' salarios mínimos.');
  return{filas:filas,desc:desc,dias:total,base:base,baseAnt:baseAnt,sueldoAnt:sAnt,dia:(sueldo+aux)/30,ds:sal/30,dv:(sueldo+com)/30,devengado:suma(filas),descuentos:suma(desc),total:suma(filas)-suma(desc),avisos:av,R:R,usaUvt:false};
}
return{vig:vig,tramo:tramo,reglas:reglas,retencion:retencion,salario:salario,costo:costo,contratista:contratista,liquidacion:liquidacion,dias360:dias360,HORAS:HORAS};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PZMotor;
