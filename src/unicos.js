'use strict';
/**
 * Nombres unicos en los catalogos de Configuracion.
 * Dentro de cada empresa, no se permiten dos registros con el mismo nombre
 * (sin importar mayusculas, tildes ni espacios de mas). Algunos catalogos son "hijos"
 * de otro (ej. una Especialidad pertenece a un Tipo): ahi el nombre solo debe ser unico dentro del mismo padre.
 * El filtro por empresa lo aplica solo db (src/db/tenant.js).
 */

// tabla (minusculas) -> { etiqueta, pk, campos: [{ col, nombre }], padre, estado }
const REGLAS = {
  tipobep:           { etiqueta: 'Tipo', art: 'un',               pk: 'TipoBepId', estado: 'TipoBepEstado', campos: [{ col: 'TipoBepNombre', nombre: 'nombre' }] },
  categoriabep:      { etiqueta: 'Clase', art: 'una',              pk: 'CatBepId',  estado: 'CatBepEstado',  padre: 'TipoBepId', campos: [{ col: 'CatBepNombre', nombre: 'nombre' }] },
  usobim:            { etiqueta: 'Uso BIM', art: 'un',            pk: 'UsoBimId',  estado: 'UsoBimEstado',  campos: [{ col: 'UsoBimNombre', nombre: 'nombre' }] },
  especialidad:      { etiqueta: 'Especialidad', art: 'una',       pk: 'EspId',     estado: 'EspEstado',     padre: 'TipoBepId', campos: [{ col: 'EspNombre', nombre: 'nombre' }] },
  categoriaelemento: { etiqueta: 'Categoría', art: 'una',          pk: 'CatEleId',  estado: 'CatEleEstado',  padre: 'EspId', campos: [{ col: 'CatEleNombre', nombre: 'nombre' }] },
  elemento:          { etiqueta: 'Elemento', art: 'un',           pk: 'EleId',     estado: 'EleEstado',     padre: 'CatEleId', campos: [{ col: 'EleNombre', nombre: 'nombre' }] },
  leyendalod:        { etiqueta: 'LOD', art: 'un',                pk: 'LeyLodId',  estado: 'LeyLodEstado',  campos: [{ col: 'LeyLodNombre', nombre: 'nombre' }] },
  parametroloi:      { etiqueta: 'Parámetro LOI', art: 'un',      pk: 'ParLoiId',  estado: 'ParLoiEstado',  campos: [{ col: 'ParLoiNombre', nombre: 'nombre' }] },
  organizacionbep:   { etiqueta: 'Organización', art: 'una',       pk: 'OrgBepId',  estado: 'OrgBepEstado',  campos: [{ col: 'OrgBepNombre', nombre: 'nombre' }] },
  rolbep:            { etiqueta: 'Rol', art: 'un',                pk: 'RolBepId',  estado: 'RolBepEstado',  campos: [{ col: 'RolBepNombre', nombre: 'nombre' }] },
  actividad:         { etiqueta: 'Actividad', art: 'una',          pk: 'ActId',     estado: 'ActEstado',     campos: [{ col: 'ActNombre', nombre: 'nombre' }] },
  subactividad:      { etiqueta: 'Proceso', art: 'un',            pk: 'SubActId',  estado: 'SubActEstado',  padre: 'ActId', campos: [{ col: 'SubActNombre', nombre: 'nombre' }] },
  leyendaraci:       { etiqueta: 'Leyenda RACI', art: 'una',       pk: 'LeyRaciId', estado: 'LeyRaciEstado', campos: [{ col: 'LeyRaciNombre', nombre: 'nombre' }, { col: 'LeyRaciAbreviacion', nombre: 'abreviación' }] },
  plantillabep:      { etiqueta: 'Plantilla', art: 'una',          pk: 'PlaBepId',  estado: 'PlaBepEstado',  padre: 'TipoBepId', campos: [{ col: 'PlaBepNombre', nombre: 'nombre' }] },
};

/** "  Modelado   Arquitectónico " -> "modelado arquitectonico" */
function normalizar(v) {
  return String(v === null || v === undefined ? '' : v)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}

const limpiar = (v) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();

const err = (mensaje) => Object.assign(new Error(mensaje), { status: 409 });

/**
 * Lanza un error 409 con mensaje claro si `datos` repite el nombre de otro registro.
 *  tabla : nombre de la tabla (cualquier mayuscula)
 *  datos : valores finales del registro (nuevo o ya mezclado con el existente)
 *  id    : id del registro que se esta editando (0/undefined si es nuevo)
 *  previo: registro tal como estaba en la base (solo al editar); si el nombre no cambio no se revisa,
 *          asi los duplicados activos que ya existian se pueden seguir editando o desactivando (reactivar si se revisa)
 */
async function validarUnico(db, tabla, datos, id, previo) {
  const r = REGLAS[String(tabla).toLowerCase()];
  if (!r) return;
  if (datos[r.estado] !== undefined && !(datos[r.estado] === true || Number(datos[r.estado]) === 1)) return;   // desactivar siempre se permite
  for (const campo of r.campos) {
    const nuevo = normalizar(datos[campo.col]);
    if (!nuevo) continue;
    const estabaActivo = previo && (previo[r.estado] === true || Number(previo[r.estado]) === 1);
    if (estabaActivo && normalizar(previo[campo.col]) === nuevo && (!r.padre || String(previo[r.padre]) === String(datos[r.padre]))) continue;
    const p = {};
    let sql = `SELECT ${r.pk} AS id, ${campo.col} AS n, ${r.estado} AS e FROM ${tabla} WHERE 1=1`;
    if (r.padre) { sql += ` AND ${r.padre} ${datos[r.padre] === null || datos[r.padre] === undefined ? 'IS NULL' : '= @pa'}`; if (datos[r.padre] !== null && datos[r.padre] !== undefined) p.pa = datos[r.padre]; }
    const filas = await db.query(sql, p);
    const igual = filas.find((f) => Number(f.id) !== Number(id || 0) && normalizar(f.n) === nuevo);
    if (igual) {
      const inactivo = !(igual.e === true || Number(igual.e) === 1);
      const el = campo.nombre === 'abreviación' ? 'esa' : 'ese';
      const donde = r.padre ? ' dentro de este grupo' : '';
      const base = `Ya existe ${r.art} ${r.etiqueta} con ${el} ${campo.nombre} ("${limpiar(datos[campo.col])}")${donde}`;
      throw err(inactivo
        ? `${base}, pero está desactivado. Búscalo con el filtro de inactivos y actívalo en lugar de crear otro.`
        : `${base}. Usa un nombre diferente.`);
    }
  }
}

/** Busca un registro activo con el mismo nombre (para reutilizarlo en vez de duplicarlo). Devuelve su id o 0 */
async function buscarPorNombre(db, tabla, nombre) {
  const r = REGLAS[String(tabla).toLowerCase()];
  if (!r) return 0;
  const col = r.campos[0].col;
  const n = normalizar(nombre);
  if (!n) return 0;
  const filas = await db.query(`SELECT ${r.pk} AS id, ${col} AS n, ${r.estado} AS e FROM ${tabla}`);
  const f = filas.find((x) => normalizar(x.n) === n && (x.e === true || Number(x.e) === 1));
  return f ? Number(f.id) : 0;
}

module.exports = { REGLAS, normalizar, limpiar, validarUnico, buscarPorNombre };
