# Calculadora de salario y liquidación en Colombia · pluralidadz.com

Empleado (salario y liquidación), empleador (costo mensual y liquidación) y contratista (honorarios).
Página: https://pluralidadz.com/calculadora-liquidacion-laboral-colombia/ Se publica como un elemento **Raw HTML** de TagDiv Composer.

## Archivos
- `data.json`: todas las cifras y reglas, cada una con fecha de inicio (`desde`), `norma` y, en salario mínimo, auxilio y UVT, `estado`. **Es lo único que se edita cada año.**
- `motor.js`: fórmulas. No contiene cifras anuales.
- `template.html`: diseño y pantalla.
- `build.py`: valida `data.json` y genera `bloque.html` (para pegar) y `preview.html`. `python3 build.py`.
- `pruebas/casos.py`: 39 casos con la cuenta escrita aparte. `python3 pruebas/casos.py`. Si cambian las cifras de 2027, hay que actualizar las constantes del inicio.

Lo que se pega es `bloque.html`, nunca `template.html`.

## De dónde lee los datos
La página descarga `https://raw.githubusercontent.com/pluralidadz/calculadora-laboral/main/data.json` y, si falla, está dañado o es más viejo, usa los datos incluidos en el bloque.

## Cómo actualizar
1. Una cifra pasa a `"estado": "vigente"` solo con el decreto o la resolución publicados. Poner el número en `norma`.
2. Cambiar `meta.actualizado`. Ejecutar `python3 build.py --validar` y las pruebas.
3. Con la aprobación de la dirección, subir `data.json` al repositorio. No hay que volver a pegar el bloque.

### Año nuevo
Agregar una entrada con `"desde": "AAAA-01-01"` en `smmlv`, `auxilio` y `uvt`, sin borrar las anteriores, y cambiar `meta.anio`. Agregar entradas en las demás listas solo si cambió la norma. Actualizar el año en el título de Rank Math.

### Tramos
- `max`: hasta ese valor, inclusive (así viene la salud en la Ley de Rescate).
- `min`: desde ese valor, inclusive. `mas`: por encima de ese valor.
- `exoneracion.excedente`: `null`, o `{salud, sena, icbf}` si la ley cobra sobre lo que pasa del tope.

## Ley de Rescate Económico (PL 477 de 2026 Cámara, 328 Senado)
Al 18 dic 2026 solo la había aprobado el Senado. Si se sanciona, con el texto oficial en la mano: agregar entradas en `salud`, `exoneracion` y `retencion` con la fecha de vigencia, y quitar el aviso de `avisos`. Las pruebas `[Rescate]` confirman que el motor ya soporta salud por tramos y aportes sobre el excedente. Revisar si cambian los topes de 790 y 1.340 UVT.

## Supuestos
- Año de 360 días; el último día de febrero cuenta como 30.
- Retención por procedimiento 1, con los topes anuales repartidos por mes.
- Vacaciones: sueldo más comisiones, sin horas extra.
- Trabajo por días con ingreso menor al mínimo: pensión y caja por semanas, ARL sobre un mínimo completo, sin salud (Decreto 2616 de 2013). Coincide con el ejemplo de la UGPP.
- No incluye incapacidades, licencias, embargos, procedimiento 2, ICA ni sanción por mora.
