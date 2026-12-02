/* Ventana "Crear": proyecto, BEP o EIR. Un BEP o un EIR siempre nace dentro de un proyecto (uno ya creado).
   El proyecto se crea y se edita aqui mismo (ya no en Configuracion). */
function crear() {
    const vacio = () => ({campanaId: '', companiaId: '', clienteId: '', nombre: '', fechaInicio: '', fechaFin: '', estado: 'true'});
    return {
        kind: '', paso: 1, filtro: '', key: '', proyectos: [], cargando: true, esAdmin: rolEmpresa === 'admin', _modal: null,
        p: vacio(), editando: false, guardando: false, cambio: false,
        abrir(){
            const o = window._crearOpts || {}; window._crearOpts = null;
            this.kind = o.kind || '';
            this.key = o.key && o.key !== 'sin' ? o.key : '';
            this.paso = this.kind ? 2 : 1;   // con el tipo ya elegido (por ejemplo desde un proyecto) se salta a la segunda pantalla
            if (o.editar) { this.kind = 'proyecto'; this.paso = 2; this.editando = true; this.cargarProyecto(o.editar); }
            this.cargar();
            const el = document.getElementById('modalCrear');
            this._modal = bootstrap.Modal.getOrCreateInstance(el);
            el.addEventListener('hidden.bs.modal', () => {
                const refrescar = this.cambio;
                this._modal.dispose(); $("#contentCrear").empty();
                if (refrescar) refrescarProyectos();   // proyecto creado o editado: se ve en la lista (y un proyecto nuevo se abre)
            }, { once: true });
            el.addEventListener('shown.bs.modal', () => { const i = document.getElementById('pyNombre'); if (this.kind == 'proyecto' && this.paso == 2 && i) i.focus(); }, { once: true });
            this._modal.show();
        },
        cargar(){
            return fetch(baseUrl+'APIBEP/GetInfoBEP?opcion=proyecto&buscar=', { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    this.proyectos = (response.campanas || []).map(c => ({key: [c.campanaId, c.companiaId, c.clienteId].join('#'), nombre: c.campanaNombre}));
                    this.cargando = false;
                }).catch(function(error) {
                    notifyError(error, "Error al cargar los proyectos !");
                });
        },
        /** Datos completos del proyecto a editar (fechas y estado) */
        cargarProyecto(ref){
            fetch(baseUrl+'APIConfigBEP/GetListaCampanas?buscar=&estado=true', { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    const it = (response.data || []).find(x => x.campanaId == ref.campanaId && x.companiaId == ref.companiaId && x.clienteId == ref.clienteId);
                    if (!it) { notifyError(null, "No se encontro el proyecto"); return; }
                    this.p = {...it, estado: it.estado ? 'true' : 'false'};
                }).catch(function(error) { notifyError(error, "Error al cargar el proyecto !"); });
        },
        titulo(){
            if (this.editando) return 'Editar proyecto';
            if (this.paso == 1) return '¿Qué quieres crear?';
            return {bep: 'Nuevo BEP', eir: 'Nuevo EIR', proyecto: 'Nuevo proyecto'}[this.kind];
        },
        subtitulo(){
            if (this.paso == 1) return 'Un BEP o un EIR siempre se crea dentro de un proyecto.';
            return this.kind == 'proyecto' ? (this.editando ? 'Cambia los datos del proyecto.' : 'Luego, dentro del proyecto, podrás crear su BEP y su EIR.') : 'Paso 2 de 2 · Elige el proyecto';
        },
        elegir(k){
            this.kind = k; this.paso = 2;
            if (k == 'proyecto') { this.editando = false; this.p = vacio(); this.$nextTick(() => { const i = document.getElementById('pyNombre'); if (i) i.focus(); }); }
        },
        atras(){ this.paso = 1; this.kind = ''; this.key = ''; this.filtro = ''; },
        proyectosFiltrados(){
            const f = this.filtro.trim().toLowerCase();
            return f ? this.proyectos.filter(x => x.nombre.toLowerCase().includes(f)) : this.proyectos;
        },
        nuevoProyecto(){ this.kind = 'proyecto'; this.paso = 2; this.editando = false; this.p = vacio(); this.$nextTick(() => { const i = document.getElementById('pyNombre'); if (i) i.focus(); }); },
        guardarProyecto(){
            if (!this.esAdmin || this.guardando) return;
            const nombre = this.p.nombre.trim();
            if (!nombre) { notifyError(null, "Ingrese el nombre del proyecto"); return; }
            this.guardando = true; loading("init");
            fetch(baseUrl+'APIConfigBEP/PostCampanaGuardar', {
                method: 'POST', body: JSON.stringify({...this.p, nombre: nombre, estado: this.p.estado === true || this.p.estado === 'true'}),
                headers: {'Content-Type': 'application/json'}, redirect: "follow"
            })
            .then(response => response.json())
            .then(async (response) => {
                loading("end"); this.guardando = false;
                if (!/correctamente/.test(response.mensaje || '')) { notifyError(null, response.mensaje || "No se pudo guardar"); return; }
                notifySuccess("Proyecto guardado correctamente !");
                this.cambio = true;
                if (this.editando) { this._modal.hide(); return; }
                // proyecto nuevo: se cierra la ventana y se entra al proyecto, donde se crean su BEP y su EIR
                await this.cargar();
                const n = nombre.toLowerCase();
                const nuevo = this.proyectos.find(x => x.nombre.trim().toLowerCase() == n);
                if (nuevo) { window._proyectoAbierto = nuevo.key; window._proyectoTab = 'bep'; }
                this._modal.hide();
            }).catch((error) => { notifyError(error); loading("end"); this.guardando = false; });
        },
        continuar(){
            const p = this.proyectos.find(x => x.key == this.key);
            if (!p) return;
            this.cambio = false;   // se va a otra pantalla: no hace falta refrescar la lista
            this._modal.hide();
            if (this.kind == 'bep') nuevoBEP(p); else abrirEir(p);
        }
    };
}
/** Si la lista de Proyectos esta en pantalla, la vuelve a cargar */
function refrescarProyectos() {
    const h = document.getElementById('homeRoot');
    if (h && window.Alpine) { const d = Alpine.$data(h); if (d && typeof d.cargarProyectos === 'function' && !d.soloBep) { d.cargarProyectos(); return; } }
    if (window._proyectoAbierto) { navActivo = 'lista'; irA('home'); }   // creado desde otra pantalla: se abre el proyecto nuevo
}
