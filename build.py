#!/usr/bin/env python3
"""Arma el bloque Raw HTML de la calculadora de salario y liquidación de pluralidadz.com.

Uso:  python3 build.py            -> bloque.html (para pegar) y preview.html (vista previa)
      python3 build.py --validar  -> solo revisa data.json
"""
import json, os, re, sys, datetime

AQUI = os.path.dirname(os.path.abspath(__file__))
URL = 'https://raw.githubusercontent.com/pluralidadz/calculadora-laboral/main/data.json'
MES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split()
ESTADO = {'acordado': 'Acordado, pendiente de decreto', 'proyecto': 'Proyecto, pendiente de resolución'}
LISTAS = ['smmlv', 'auxilio', 'uvt', 'jornada', 'dominical', 'salud', 'pension', 'solidaridad', 'exoneracion', 'retencion']


def vig(lista, f):
    r = [x for x in lista if x['desde'] <= f]
    return r[-1] if r else lista[0]


def validar(d):
    e = []
    datetime.date.fromisoformat(d['meta']['actualizado'])
    for k in LISTAS:
        if not d.get(k):
            e.append('falta %s' % k)
            continue
        f = [x['desde'] for x in d[k]]
        [datetime.date.fromisoformat(x) for x in f]
        if f != sorted(set(f)):
            e.append('%s: fechas repetidas o en desorden' % k)
        if any(not x.get('norma') for x in d[k]):
            e.append('%s: una regla no tiene norma' % k)
    for k in ('smmlv', 'auxilio', 'uvt'):
        for x in d[k]:
            if x.get('estado') not in ('vigente', 'acordado', 'proyecto'):
                e.append('%s %s: estado inválido' % (k, x['desde']))
            if x['estado'] == 'vigente' and not re.match(r'(Decreto|Resolución)', x['norma']):
                e.append('%s %s: "vigente" exige decreto o resolución en "norma"' % (k, x['desde']))
        for a, b in zip(d[k], d[k][1:]):
            if not 1 <= b['v'] / a['v'] < 1.4:
                e.append('%s %s: el cambio frente al valor anterior no es creíble' % (k, b['desde']))
        if vig(d[k], '%d-01-01' % d['meta']['anio'])['desde'] != '%d-01-01' % d['meta']['anio']:
            e.append('%s: falta el valor de %d' % (k, d['meta']['anio']))
    return e


def cop(n):
    return '$' + '{:,.0f}'.format(int(n + 0.5)).replace(',', '.')


def main():
    d = json.load(open(AQUI + '/data.json', encoding='utf-8'))
    e = validar(d)
    if e:
        sys.exit('Errores en data.json:\n  ' + '\n  '.join(e))
    if '--validar' in sys.argv:
        return print('OK')
    f = '%d-01-01' % d['meta']['anio']
    r = {k: vig(d[k], f) for k in LISTAS}
    S, A, a = r['smmlv']['v'], r['auxilio']['v'], datetime.date.fromisoformat(d['meta']['actualizado'])
    nota = lambda x: ESTADO.get(x['estado'], x['norma'])
    V = dict(anio=d['meta']['anio'], fecha='%d de %s de %d' % (a.day, MES[a.month - 1], a.year), smmlv=cop(S), auxilio=cop(A),
             total=cop(S + A), hora=cop(S / r['jornada']['divisor']), horas=r['jornada']['horas'],
             integral=cop(S * d['topes']['integral_min']), uvt=cop(r['uvt']['v']), smmlv_n=nota(r['smmlv']),
             auxilio_n=nota(r['auxilio']), uvt_n=nota(r['uvt']),
             neto=cop(S * (1 - r['salud']['trabajador'][0]['t'] - r['pension']['trabajador']) + A))
    h = open(AQUI + '/template.html', encoding='utf-8').read()
    h = re.sub(r'__V_(\w+?)__', lambda m: str(V[m.group(1)]), h)
    motor = open(AQUI + '/motor.js', encoding='utf-8').read().split("if(typeof module")[0]
    h = h.replace('/*__MOTOR__*/', motor)
    h = h.replace('/*__DATA__*/null', json.dumps(d, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/'))
    h = h.replace('__DATA_URL__', URL)
    assert '__V_' not in h and '/*__' not in h
    open(AQUI + '/bloque.html', 'w', encoding='utf-8').write(h)
    open(AQUI + '/preview.html', 'w', encoding='utf-8').write(
        '<!DOCTYPE html><html lang="es-CO"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        '<title>Calculadora de salario y liquidación %s en Colombia</title></head><body style="margin:0;background:#fff">%s</body></html>' % (V['anio'], h))
    print('OK bloque.html · %d KB · cifras %s · %s' % (len(h.encode()) // 1024, V['anio'], V['fecha']))


if __name__ == '__main__':
    main()
