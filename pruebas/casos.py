#!/usr/bin/env python3
"""Pruebas del motor. El valor esperado se calcula aquí con la cuenta escrita a mano, sin usar motor.js.
Uso: python3 pruebas/casos.py"""
import json, subprocess, os, copy
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D=json.load(open(R+'/data.json',encoding='utf-8'))
S=1927746;A=294254;S6=1750905;A6=249095;U=55673
C=[]
def c(n,fn,o,esp,campo='total',datos=None): C.append(dict(n=n,fn=fn,o=o,esp=esp,campo=campo,d=datos or D))
F='2027-01-15'
# --- Empleado
c('mínimo neto','salario',dict(fecha=F,sueldo=S,auxilio=True),S*.92+A)
c('mínimo neto 2026','salario',dict(fecha='2026-12-15',sueldo=S6,auxilio=True),S6*.92+A6)
c('dos mínimos exactos, conserva auxilio','salario',dict(fecha=F,sueldo=2*S,auxilio=True),2*S*.92+A)
c('dos mínimos más un peso, sin auxilio','salario',dict(fecha=F,sueldo=2*S+1,auxilio=True),(2*S+1)*.92)
h=S/210
c('10 extras diurnas y 4 nocturnas','salario',dict(fecha=F,sueldo=S,auxilio=True,horas=dict(hed=10,hen=4)),(S+h*12.5+h*7)*.92+A)
c('8 h dominicales en junio, 90 %','salario',dict(fecha='2027-06-15',sueldo=S,auxilio=True,horas=dict(dd=8)),(S+h*8*1.9)*.92+A)
c('8 h dominicales en julio, 100 %','salario',dict(fecha='2027-07-15',sueldo=S,auxilio=True,horas=dict(dd=8)),(S+h*8*2)*.92+A)
# 8 millones: 4,15 mínimos. FSP 1 % antes de abril, 1,5 % después
def ret(n,ap,ded=0):
    b=n-ap; ex=min((b-ded)*.25,790/12*U); al=min(ded+ex,b*.4,1340/12*U); g=(b-al)/U
    for m,t,k in [(2300,.39,770),(945,.37,268),(640,.35,162),(360,.33,69),(150,.28,10),(95,.19,0)]:
        if g>m: return round(((g-m)*t+k)*U/1000)*1000
    return 0
x=8e6;a=x*.09; c('8 millones en marzo, solidaridad 1 %','salario',dict(fecha='2027-03-15',sueldo=x),x-a-ret(x,a))
a=x*.095; c('8 millones en abril, solidaridad 1,5 %','salario',dict(fecha='2027-04-15',sueldo=x),x-a-ret(x,a))
a=x*.09; c('8 millones en abril, en transición','salario',dict(fecha='2027-04-15',sueldo=x,transicion=True),x-a-ret(x,a))
x=15e6;a=x*.09;c('15 millones con dependiente','salario',dict(fecha=F,sueldo=x,dependientes=True),x-a-ret(x,a,min(1.5e6,32*U)))
x=26e6;i=x*.7;a=i*.09;c('integral de 26 millones','salario',dict(fecha=F,sueldo=x,integral=True),x-a-ret(x,a))
x=60e6;i=25*S;a=i*.10;c('60 millones, tope de 25 mínimos','salario',dict(fecha=F,sueldo=x),x-a-ret(x,a))
# --- Empleador
b=S+A
c('empresa, mínimo, riesgo I','costo',dict(fecha=F,sueldo=S,auxilio=True,arl=0,tipo='empresa'),b+S*(.12+.00522+.04)+b/12*2.12+S/24)
c('hogar, mínimo','costo',dict(fecha=F,sueldo=S,auxilio=True,arl=0,tipo='hogar'),b+S*(.085+.12+.00522+.04)+b/12*2.12+S/24)
c('persona natural con un trabajador','costo',dict(fecha=F,sueldo=S,auxilio=True,arl=0,tipo='natural1'),b+S*(.085+.05+.12+.00522+.04)+b/12*2.12+S/24)
x=20e6;c('empresa, 20 millones, sin exoneración','costo',dict(fecha=F,sueldo=x,arl=0,tipo='empresa'),x+x*(.085+.05+.12+.00522+.04)+x/12*2.12+x/24)
q=8*90000;ax=A/30*8;c('hogar, 8 días al mes a 90.000','costo',dict(fecha=F,porDias=dict(dias=8,pago=90000),auxilio=True,arl=0,tipo='hogar'),q+ax+S/2*.16+S*.00522+(q+ax)/12*2.12+q/24)
# ejemplo oficial UGPP 2026: 8 días, empleador 149.212 y trabajador 35.018
c('ejemplo UGPP, parte del trabajador','costo',dict(fecha='2026-12-15',porDias=dict(dias=8,pago=31250),arl=0,tipo='hogar'),35018,'trabajador')
# --- Contratista
x=5e6;i=2e6;c('contratista de 5 millones','contratista',dict(fecha=F,honorarios=x,arl=0,modo='tabla'),x-i*(.285+.00522))
x=3e6;c('contratista de 3 millones, base mínima','contratista',dict(fecha=F,honorarios=x,arl=0,modo='tabla'),x-S*(.285+.00522))
x=5e6;a=i*(.285);c('contratista riesgo V, honorarios 11 %','contratista',dict(fecha=F,honorarios=x,arl=4,modo=.11),x-a-round((x-a)*.11/1000)*1000)
x=25e6;i=10e6;a=i*(.285+.00522+.015);c('contratista de 25 millones en mayo','contratista',dict(fecha='2027-05-15',honorarios=x,arl=0,modo='tabla'),x-a-ret(x,a))
c('contratista por debajo del mínimo','contratista',dict(fecha=F,honorarios=1e6,arl=0,modo='tabla'),1e6)
# --- Liquidación
L=dict(auxilio=True,tipo='indefinido',motivo='renuncia',prima='al_dia',cesantias='no')
def l(**k): return {**L,**k}
c('renuncia 1 ene a 30 jun','liquidacion',l(inicio='2027-01-01',retiro='2027-06-30',sueldo=S),b/2+b/2*.06+b/2+S/4)
c('despido, 3 años exactos, solo indemnización','liquidacion',l(inicio='2024-07-01',retiro='2027-06-30',sueldo=S,motivo='sin_justa',vacTomadas=45),b/2*2+b/2*.06+S/30*70)
c('despido a los 4 meses: 30 días completos','liquidacion',l(inicio='2027-02-01',retiro='2027-05-31',sueldo=S,motivo='sin_justa'),b/3+b/3*.04+b/3+S/6+S)
x=20e6;c('despido, sueldo alto, 2 años','liquidacion',l(inicio='2025-07-01',retiro='2027-06-30',sueldo=x,motivo='sin_justa',vacTomadas=30),x+x/2*.06+x/30*35)
# sale el 15 de enero de 2027, entró el 1 de marzo de 2026, cesantías sin consignar
b6=S6+A6;ca=b6*300/360;cn=b*15/360
c('cruza 2026 y 2027','liquidacion',l(inicio='2026-03-01',retiro='2027-01-15',sueldo=S,cesantias='todo'),ca+ca*.1+cn+cn*15*.12/360+cn+S*315/720)
c('cruza años y debe la prima de diciembre','liquidacion',l(inicio='2026-03-01',retiro='2027-01-15',sueldo=S,cesantias='todo',prima='debe_anterior'),ca+ca*.1+cn+cn*15*.12/360+cn+b6/2+S*315/720)
c('término fijo, faltan 3 meses','liquidacion',l(inicio='2027-01-01',retiro='2027-06-30',sueldo=3e6,tipo='fijo',finContrato='2027-09-30',motivo='sin_justa'),(3e6+A)*1.03+1.5e6*.5+9e6)
c('obra, faltan 5 días: mínimo 15','liquidacion',l(inicio='2027-01-01',retiro='2027-06-30',sueldo=3e6,tipo='obra',finContrato='2027-07-05',motivo='sin_justa'),(3e6+A)*1.03+1.5e6*.5+1.5e6)
c('salario integral','liquidacion',l(inicio='2027-01-01',retiro='2027-06-30',sueldo=26e6,integral=True),26e6/4)
c('10 días de salario pendiente','liquidacion',l(inicio='2027-07-01',retiro='2027-07-10',sueldo=S,diasSinPagar=10),b/3-S/3*.08+b/36+b/36*10*.12/360+b/36+S/72)
c('comisiones suman, extras no entran a vacaciones','liquidacion',l(inicio='2027-01-01',retiro='2027-06-30',sueldo=S,comisiones=200000,extras=100000),(b+3e5)*1.03+(S+2e5)/4)
c('sale el 28 de febrero: mes completo','liquidacion',l(inicio='2027-01-01',retiro='2027-02-28',sueldo=S),b/6+b/6*.02+b/6+S/12)
# --- Ley de Rescate (texto del Senado): solo prueba que bastaría cambiar data.json
Z=copy.deepcopy(D)
Z['salud'].append(dict(desde='2027-01-01',trabajador=[dict(max=3,t=.04),dict(max=4,t=.045),dict(max=10,t=.055),dict(max=20,t=.06),dict(max=25,t=.065)],empleador=.085,independiente=[dict(max=None,t=.125)],norma='x'))
Z['exoneracion'].append(dict(desde='2027-01-01',tope=3,incluye_tope=True,excedente=dict(salud=.15,icbf=.05,sena=.03),norma='x'))
x=12e6;c('[Rescate] salud de 12 millones sube 180.000','salario',dict(fecha=F,sueldo=x),660000,'menos.0.v',Z)
c('[Rescate] costo extra de 12 millones','costo',dict(fecha=F,sueldo=x,arl=0,tipo='empresa'),x+(x-3*S)*.23+x*(.12+.00522+.04)+x/12*2.12+x/24,'total',Z)
c('[Rescate] 3 mínimos exactos sigue en 4 %','salario',dict(fecha=F,sueldo=3*S),3*S*.04,'menos.0.v',Z)
js="const M=require('%s/motor.js');const C=JSON.parse(require('fs').readFileSync(0));console.log(JSON.stringify(C.map(c=>c.campo.split('.').reduce((a,k)=>a[k],M[c.fn](c.d,c.o)))))"%R
out=json.loads(subprocess.run(['node','-e',js],input=json.dumps(C),capture_output=True,text=True,check=True).stdout)
mal=0
for k,v in zip(C,out):
    ok=abs(v-k['esp'])<1; mal+=not ok
    print('%s %-52s %15s %15s'%('OK ' if ok else 'MAL',k['n'],f"{v:,.0f}",f"{k['esp']:,.0f}"))
print(len(C)-mal,'de',len(C),'casos bien'); raise SystemExit(mal>0)
