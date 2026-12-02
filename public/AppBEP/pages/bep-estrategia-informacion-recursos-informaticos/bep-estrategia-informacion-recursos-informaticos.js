/* Estrategia de informacion > Recursos informaticos (lista de software, hardware y otros) y Entorno Comun de Datos (CDE) */
function recursosInformaticos() {
    const vacioRecurso = () => ({RecInfId: 0, RevBepId: RevBepId, RecInfClase: "Software", RecInfTipoInformacion: "", RecInfNombre: "", RecInfFormato: "", RecInfVersion: "", RecInfObservacion: "",
        RecInfFecha: obtenerFechaActual(true), RecInfFechaAct: obtenerFechaActual(true), RecInfEstado: true, RecInfUsuarioId: usuarioId});
    const vacioCde = () => ({EcdBepId: 0, RevBepId: RevBepId, EcdBepNombre: "", EcdBepUrl: "", EcdBepComentario: "", EcdBepFecha: obtenerFechaActual(true), EcdBepFechaAct: obtenerFechaActual(true), EcdBepEstado: true, EcdBepUsuarioId: usuarioId});
    return {
        vista: 'recursos', filtro: 'todos', combo: null, comboIdx: -1,
        // ---- recursos informaticos ----
        data: [], showNew: false, campos: vacioRecurso(),
        clases: [{id: "Software", icono: "bi-window-stack"}, {id: "Hardware", icono: "bi-pc-display-horizontal"}, {id: "Otro", icono: "bi-three-dots"}],
        filtros: [{id: 'todos', nombre: 'Todos'}, {id: 'Software', nombre: 'Software'}, {id: 'Hardware', nombre: 'Hardware'}, {id: 'Otro', nombre: 'Otros'}],
        sugTipos: ["Modelos de información", "Diseño y planimetría arquitectónica", "Diseño estructural", "Análisis estructural", "Metrados y estimación de costos", "Coordinación 3D y detección de interferencias",
            "Lectura de nube de puntos", "Modelado BIM para arquitectura", "Modelado BIM para estructuras", "Modelado BIM para especialidades", "Elaboración de presupuestos", "Planes, asignación de recursos y seguimiento"],
        // nombre sugerido y su formato nativo (al elegir uno, el formato se propone solo si esta vacio)
        sugNombres: [{nombre: "Revit", formato: "RVT"}, {nombre: "Tekla", formato: "TEK"}, {nombre: "ETABS", formato: "EDB"}, {nombre: "S10", formato: "S2K"}, {nombre: "Navisworks", formato: "NWF"},
            {nombre: "Archicad", formato: "PLN"}, {nombre: "Recap", formato: "RCP"}, {nombre: "MS Project", formato: "MPP"}],
        sugFormatos: ["RVT", "IFC", "TEK", "EDB", "S2K", "NWF", "PLN", "RCP", "MPP"],
        // ---- entorno comun de datos ----
        dataCde: [], showNewCde: false, camposCde: vacioCde(),
        plataformasCDE: ["Autodesk BIM 360", "Autodesk Forma", "Autodesk Construction Cloud", "Aconex", "Trimble Connect", "Bentley ProjectWise", "Dalux", "Thinkproject", "Revizto", "Bimsync", "Kairnial", "PlanGrid", "Otra"],

        automatico(){
            this.listaRecursos(); this.listaEComunDatos();
            this.$nextTick(() => this.iniciarAyuda());
        },
        /** Ventanita "¿Qué dice el formato?" */
        iniciarAyuda(){
            const el = this.$refs.ayuda;
            if (!el || !window.bootstrap) return;
            new bootstrap.Popover(el, {
                html: true, trigger: 'focus', placement: 'bottom', customClass: 'bep-popover-formato', title: '¿Qué dice el formato?',
                content: '<ul class="ps-3 mb-2">' +
                    '<li class="mb-1">El numeral 3 del BEP pide cuatro datos por recurso: tipo de información, nombre del recurso informático, formato nativo y versión.</li>' +
                    '<li class="mb-1">En el plan de movilización (5.1), el equipo de TI verifica que todos los equipos tengan la versión indicada, instalada y actualizada, y remite a esta lista.</li>' +
                    '<li>El formato del EIR (F.6) pide al cliente su propia lista de software y plataformas requeridos. Más adelante, esta lista servirá para compararlas.</li></ul>' +
                    '<p class="small text-body-secondary mb-0">Fuente: Formatos N° 04 y 05 del Plan BIM Perú y el instructivo del Formato N° 04. Clase de recurso y observación son agregados de BEP Cloud.</p>'
            });
        },

        // ================= Recursos informaticos =================
        conteo(f){ return f == 'todos' ? this.data.length : this.data.filter(x => x.clase == f).length; },
        filas(){ return this.filtro == 'todos' ? this.data : this.data.filter(x => x.clase == this.filtro); },
        cols(){
            const clase = {Software: 'bg-primary-subtle text-primary-emphasis', Hardware: 'bg-success-subtle text-success-emphasis', Otro: 'bg-secondary-subtle text-secondary-emphasis'};
            return [
                {t: 'Tipo de información', c: 'tipoInformacion', cls: 'fw-semibold', prioridad: 1},
                {t: 'Nombre del recurso informático', c: 'nombre', prioridad: 2},
                {t: 'Formato nativo de la información', c: 'formato', prioridad: 4},
                {t: 'Versión', c: 'version', cls: 'text-nowrap', prioridad: 5},
                {t: 'Clase', prioridad: 3, texto: (x) => x.clase, render: (x) => '<span class="badge rounded-pill ' + (clase[x.clase] || clase.Otro) + ' fw-medium px-3 py-2">' + bepEsc(x.clase) + '</span>'},
                {t: 'Observación', c: 'observacion', prioridad: 300}
            ];
        },
        /** En solo lectura (ver un BEP) no hay botones de editar ni eliminar */
        acciones(){
            if (!edicionBep) return null;
            return {editar: {fn: (item) => this.editarRecurso(item), titulo: 'Editar recurso'}, eliminar: {fn: (item) => this.eliminarRecurso(item), titulo: 'Eliminar recurso'}};
        },
        // ---- listas desplegables propias (Tipo de información, Nombre y Formato) ----
        _campoCombo(k){ return {tipo: 'RecInfTipoInformacion', nombre: 'RecInfNombre', formato: 'RecInfFormato'}[k]; },
        opcionesCombo(k){
            const todas = k == 'tipo' ? this.sugTipos : k == 'nombre' ? this.sugNombres.map(x => x.nombre) : this.sugFormatos;
            const t = (this.campos[this._campoCombo(k)] || '').trim().toLowerCase();
            if (!t || todas.some(x => x.toLowerCase() == t)) return todas;     // sin texto (o ya elegido): se muestran todas
            return todas.filter(x => x.toLowerCase().includes(t));
        },
        abrirCombo(k, todas){ this.combo = k; this.comboIdx = -1; },
        cerrarCombo(k){ if (this.combo == k) { this.combo = null; this.comboIdx = -1; } },
        moverCombo(k, d){
            if (this.combo != k) { this.abrirCombo(k); return; }
            const n = this.opcionesCombo(k).length; if (!n) return;
            this.comboIdx = (this.comboIdx + d + n) % n;
            this.$nextTick(() => { const a = document.querySelector('.ri-combo-lista li.activo'); if (a) a.scrollIntoView({block: 'nearest'}); });
        },
        elegirCombo(k, valor){
            const v = valor || this.opcionesCombo(k)[this.comboIdx];
            if (v === undefined) { this.cerrarCombo(k); return; }
            this.campos[this._campoCombo(k)] = v;
            if (k == 'nombre') this.sugerirFormato();
            this.cerrarCombo(k);
        },
        sugerirFormato(){
            const s = this.sugNombres.find(x => x.nombre.toLowerCase() == (this.campos.RecInfNombre || '').trim().toLowerCase());
            if (s && !(this.campos.RecInfFormato || '').trim()) this.campos.RecInfFormato = s.formato;
        },
        listaRecursos(){
            loading("init");
            fetch(baseUrl+'APIBEP/GetListaRecursosInformaticos?RevBepId='+RevBepId, { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    this.data = response.SDTListaRecursosInformaticos || []; loading("end");
                    this.$nextTick(() => readOnlyBEP("recursosinf"));
                }).catch(function(error) {
                    notifyError(error, "Error cargar lista de Recursos informáticos !"); loading("end");
                });
        },
        guardarRecurso(){
            const c = this.campos;
            ['RecInfTipoInformacion', 'RecInfNombre', 'RecInfFormato', 'RecInfVersion', 'RecInfObservacion'].forEach(k => { c[k] = (c[k] || '').trim(); });
            if (!c.RecInfClase || !c.RecInfTipoInformacion || !c.RecInfNombre) { notifyError(null, "Completa la clase, el tipo de información y el nombre del recurso"); return; }
            loading("init");
            c.RecInfFechaAct = obtenerFechaActual(true);
            c.RecInfUsuarioId = usuarioId;
            fetch(baseUrlT+'RecursoInformatico/'+c.RecInfId, {
                method: c.RecInfId == 0 ? 'POST' : 'PUT',
                body: JSON.stringify(c),
                headers:{'Content-Type': 'application/json'},
                redirect: "follow"
            })
            .then(response => {
                if (response.status > 300) { throw new Error("Error al guardar el recurso informático");}
                return response.json();
            })
            .then(() => {
                notifySuccess(c.RecInfId == 0 ? "Recurso informático guardado correctamente !" : "Recurso informático editado correctamente !"); loading("end");
                this.listaRecursos();
                this.cancelarRecurso();
            }).catch(function(error) {
                notifyError(error); loading("end");
            });
        },
        cancelarRecurso(){ this.showNew = false; this.campos = vacioRecurso(); },
        async editarRecurso(item){
            this.showNew = true;
            loading("init");
            const consultaItem = await fetch(baseUrlT+'RecursoInformatico/'+item.id, { method: 'GET' });
            this.campos = await consultaItem.json();
            loading("end");
            this.$nextTick(() => { const f = document.getElementById('riClase'); if (f) f.scrollIntoView({behavior: 'smooth', block: 'center'}); });
        },
        async eliminarRecurso(item){
            if(!await confirmar("Seguro deseas eliminar el recurso informático ?")) return;
            loading("init");
            const consultaItem = await fetch(baseUrlT+'RecursoInformatico/'+item.id, { method: 'GET' });
            const responseItem = await consultaItem.json();
            responseItem.RecInfFechaAct = obtenerFechaActual(true);
            responseItem.RecInfEstado = false;
            responseItem.RecInfUsuarioId = usuarioId;
            fetch(baseUrlT+'RecursoInformatico/'+item.id, {
                method: 'PUT',
                body: JSON.stringify(responseItem),
                headers:{'Content-Type': 'application/json'},
                redirect: "follow"
            }).then(response => response.json())
            .then(() => {
                notifySuccess("Recurso informático eliminado correctamente !"); loading("end");
                this.listaRecursos();
            }).catch(function(error) {
                notifyError(error, "Error al eliminar el recurso informático !"); loading("end");
            });
        },

        // ================= Entorno Comun de Datos (CDE) =================
        listaEComunDatos(){
            loading("init");
            fetch(baseUrl+'APIBEP/GetListaEComunicacion?opcion=eComunDatos&RevBepId='+RevBepId, { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    this.dataCde = response.SDTListaEComunicacion; loading("end");
                    this.$nextTick(() => readOnlyBEP("recursosinf"));
                }).catch(function(error) {
                    notifyError(error, "Error cargar lista Entorno Común de Datos !"); loading("end");
                });
        },
        guardarEComunDatos(){
            loading("init");
            this.camposCde.EcdBepFechaAct = obtenerFechaActual(true);
            this.camposCde.EcdBepUsuarioId = usuarioId;
            fetch(baseUrlT+'EntornoDatosBEP/'+this.camposCde.EcdBepId, {
                method: this.camposCde.EcdBepId == 0 ? 'POST' : 'PUT',
                body: JSON.stringify(this.camposCde),
                headers:{'Content-Type': 'application/json'},
                redirect: "follow"
            })
            .then(response => {
                if (response.status > 300) { throw new Error("Error al guardar Entorno Común de Datos");}
                return response.json();
            })
            .then((response) => {
                this.camposCde.gx_md5_hash = response.gx_md5_hash;
                if (this.camposCde.EcdBepId == 0) {
                    notifySuccess("Entorno Común de Datos guardado correctamente !"); loading("end");
                }else{
                    notifySuccess("Entorno Común de Datos editado correctamente !"); loading("end");
                }
                this.listaEComunDatos();
                this.cancelarEComunDatos();
            }).catch(function(error) {
                notifyError(error); loading("end");
            });
        },
        cancelarEComunDatos(){
            this.showNewCde = false;
            this.camposCde = vacioCde();
        },
        async editarEComunDatos(item){
            this.showNewCde = true;
            loading("init");
            const consultaItem = await fetch(baseUrlT+'EntornoDatosBEP/'+item.id, { method: 'GET' });
            this.camposCde = await consultaItem.json();
            if (this.camposCde.EcdBepNombre && !this.plataformasCDE.includes(this.camposCde.EcdBepNombre)) this.plataformasCDE.push(this.camposCde.EcdBepNombre);   // plataforma guardada antes que no esta en la lista
            loading("end");
        },
        async eliminarEComunDatos(item){
            if(!await confirmar("Seguro deseas eliminar Entorno Común de Datos ?")) return;

            loading("init");
            const consultaItem = await fetch(baseUrlT+'EntornoDatosBEP/'+item.id, { method: 'GET' });
            const responseItem = await consultaItem.json();
            responseItem.EcdBepFechaAct = obtenerFechaActual(true);
            responseItem.EcdBepEstado = false;
            responseItem.EcdBepUsuarioId = usuarioId;

            fetch(baseUrlT+'EntornoDatosBEP/'+item.id, {
                method: 'PUT',
                body: JSON.stringify(responseItem),
                headers:{'Content-Type': 'application/json'},
                redirect: "follow"
            }).then(response => response.json())
            .then(() => {
                notifySuccess("Entorno Común de Datos eliminado correctamente!"); loading("end");
                this.listaEComunDatos();
            }).catch(function(error) {
                notifyError(error, "Error al eliminar Entorno Común de Datos !"); loading("end");
            });
        }
    }
}
