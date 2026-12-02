function alcance() {
    return {
        data: [], especialidades: [], especialidadesUncheck: [], listaAgregarEspecialidad: [], leyendaLOD: [], detalleLOD: [], categorias: [], categoriasUncheck: [], listaAgregarDetalleLOD: [], checkAll: true, listaAgregarDetalleLOI: [],
        EspBepIdActivo: 0, EspIdActivo: 0, DetLodIdActivo: 0, maximizado: false,
        seleccion: [], ultimaFila: null, lodAplicar: '', historial: [], original: {}, guardando: false, _salida: null, masAbajo: false, _obsLista: null,
        Plantilla: {PlaBepId: 0, PlaBepNombre: "", TipoBepId: TipoBepId, PlaBepFecha: obtenerFechaActual(true), PlaBepFechaAct: obtenerFechaActual(true), PlaBepEstado: true, PlaBepUsuarioId: usuarioId, RevBepId: RevBepId, ProBepId: ProBepId},
        automatico(){
            this.listaEspecialidadesBep(); 
            this.listaEspecialidades();
            this.listaLeyendaLOD();
            // Aviso del navegador si se cierra o recarga la pestana con cambios sin guardar (un solo aviso activo a la vez)
            if (window.__alcanceSalida) window.removeEventListener('beforeunload', window.__alcanceSalida);
            this._salida = (e) => { if (edicionBep && this.hayCambios()) { e.preventDefault(); e.returnValue = ''; } };
            window.__alcanceSalida = this._salida;
            window.addEventListener('beforeunload', this._salida);
            // Aviso "hay mas especialidades abajo": se recalcula cuando cambia el tamano de la lista o de su contenido
            this.$nextTick(() => {
                const el = this.$refs.listaEsp;
                if (!el) return;
                this.revisarLista();
                if (window.ResizeObserver) {
                    this._obsLista = new ResizeObserver(() => this.revisarLista());
                    this._obsLista.observe(el);
                    if (el.firstElementChild) this._obsLista.observe(el.firstElementChild);
                }
            });
        },
        destroy(){
            if (this._salida) window.removeEventListener('beforeunload', this._salida);
            if (this._obsLista) this._obsLista.disconnect();
        },
        // true si la lista de especialidades tiene mas elementos por ver hacia abajo
        revisarLista(){
            const el = this.$refs.listaEsp;
            if (!el) return;
            this.masAbajo = el.scrollHeight - el.scrollTop - el.clientHeight > 6;
        },
        bajarLista(){
            const el = this.$refs.listaEsp;
            if (el) el.scrollBy({ top: Math.max(120, Math.round(el.clientHeight * 0.7)), behavior: 'smooth' });
        },
        listaEspecialidadesBep(){
            loading("init");
            fetch(baseUrl+'APIBEP/GetListaAlcanceBEP?opcion=especialidadesBEP&RevBepId='+RevBepId, { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    this.data = response.SDTListaAlcanceBEP; loading("end");
                    if (this.data.length > 0) {
                        this.EspBepIdActivo = this.data[0].id;
                        this.EspIdActivo = this.data[0].idEspecialidad;
                        this.$nextTick(() => {
                            this.listaAlcanceLOD(this.EspBepIdActivo, this.EspIdActivo);
                        });
                    }else {
                        this.EspBepIdActivo = 0;
                        this.EspIdActivo = 0;
                        this.detalleLOD = [];
                    }
                }).catch(function(error) {
                    notifyError(error, "Error cargar lista Especialidades Bep !"); loading("end");
                });
        },
        listaEspecialidades(){
            fetch(baseUrl+'APIBEP/GetListaAlcanceBEP?opcion=especialidades&RevBepId=0&parametro='+TipoBepId, { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    this.especialidades = response.SDTListaAlcanceBEP;
                }).catch(function(error) {
                    notifyError(error, "Error cargar lista Especialidades !");
                });
        },
        listaLeyendaLOD(){
            fetch(baseUrl+'APIBEP/GetListaAlcanceBEP?opcion=leyendaLOD&RevBepId=0', { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    this.leyendaLOD = response.SDTListaAlcanceBEP;
                }).catch(function(error) {
                    notifyError(error, "Error cargar lista Leyenda LOD !");
                });
        },
        // recargar=true: se vuelve a leer la MISMA especialidad (ej. tras agregar elementos o parametros LOI) sin
        // vaciar la tabla: se conservan los cambios sin guardar, la seleccion y la posicion de desplazamiento.
        listaAlcanceLOD(id, espId, recargar = false){
            const mismo = recargar && this.EspBepIdActivo == id;
            const pendientes = mismo ? this.cambiosPendientes() : [];
            $(".card-bep").removeClass("card-activo");
            $("#esPCard_"+id).addClass("card-activo");
            this.EspBepIdActivo = id;
            this.EspIdActivo = espId;
            if (!mismo) { this.detalleLOD = []; this.seleccion = []; this.ultimaFila = null; this.historial = []; this.original = {}; }
            loading("init");
            fetch(baseUrl+'APIBEP/GetListaAlcanceLOD?EspBepId='+id, { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    const filas = response.SDTListaAlcanceLOD;
                    const guardado = {};
                    filas.forEach(d => { guardado[d.idDetLod] = { l: Number(d.idLOD) || 0, o: d.observacion || '' }; });
                    pendientes.forEach(p => {
                        const f = filas.find(d => d.idDetLod == p.idDetLod);
                        if (f) { f.idLOD = p.idLOD; f.observacion = p.observacion; }
                    });
                    this.original = guardado;
                    this.detalleLOD = filas;
                    this.seleccion = this.seleccion.filter(i => guardado[i]);
                    this.$nextTick(() => readOnlyBEP("alcance")); loading("end");

                    /*
                    this.$nextTick(() => {
                        const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
                        tooltipTriggerList.forEach(el => new bootstrap.Tooltip(el));
                    });*/
                }).catch(function(error) {
                    notifyError(error, "Error cargar lista Detalle LOD !");
                });
        },
        totalElementos(id){
            return this.detalleLOD.filter(item => item.idCategoria === id).length;
        },
        // Pantalla ampliada de la tabla (Esc o el mismo boton la reduce)
        alternarMaximizado(){
            this.maximizado = !this.maximizado;
        },
        // true si TODOS los elementos de la especialidad tienen ese LOD
        todosLOD(id){
            return this.detalleLOD.length > 0 && this.detalleLOD.every(d => d.idLOD == id);
        },
        // true si solo ALGUNOS lo tienen (estado intermedio del encabezado)
        parcialLOD(id){
            const n = this.detalleLOD.filter(d => d.idLOD == id).length;
            return n > 0 && n < this.detalleLOD.length;
        },
        // Encabezado de una columna: marca ese LOD en todos los elementos; si ya estaba en todos, lo quita de todos.
        // No guarda: igual que al marcar uno por uno, hay que pulsar Guardar.
        columnaLOD(id){
            if (!edicionBep || this.detalleLOD.length == 0) return;
            const quitar = this.todosLOD(id);
            this.aplicarLOD(this.detalleLOD, quitar ? 0 : id);
        },
        limpiarLOD(){
            this.aplicarLOD(this.detalleLOD, 0);
        },

        // ---------- M-01: edicion en bloque ----------
        // Cambia el LOD de varias filas a la vez y recuerda el estado anterior para poder deshacer (hasta 50 pasos).
        instantanea(){
            const s = {};
            this.detalleLOD.forEach(d => { s[d.idDetLod] = Number(d.idLOD) || 0; });
            return s;
        },
        recordar(antes){
            this.historial.push(antes);
            if (this.historial.length > 50) this.historial.shift();
        },
        aplicarLOD(filas, id){
            if (!edicionBep) return;
            const antes = this.instantanea();
            let cambio = false;
            filas.forEach(d => { if ((Number(d.idLOD) || 0) !== id) { d.idLOD = id; cambio = true; } });
            if (cambio) this.recordar(antes);
        },
        deshacer(){
            if (!edicionBep) return;
            const s = this.historial.pop();
            if (!s) return;
            this.detalleLOD.forEach(d => { if (d.idDetLod in s) d.idLOD = s[d.idDetLod]; });
        },
        // seleccion de filas (checkbox a la izquierda; con Mayus se marca un rango)
        estaSel(d){ return this.seleccion.includes(d.idDetLod); },
        filasSeleccionadas(){ return this.detalleLOD.filter(d => this.estaSel(d)); },
        alternarFila(index, event){
            const d = this.detalleLOD[index];
            if (!d) return;
            const marcar = !this.estaSel(d);
            let desde = index, hasta = index;
            if (event && event.shiftKey && this.ultimaFila !== null && this.ultimaFila < this.detalleLOD.length) {
                desde = Math.min(index, this.ultimaFila); hasta = Math.max(index, this.ultimaFila);
            }
            const ids = this.detalleLOD.slice(desde, hasta + 1).map(x => x.idDetLod);
            this.seleccion = marcar ? [...new Set([...this.seleccion, ...ids])] : this.seleccion.filter(i => !ids.includes(i));
            this.ultimaFila = index;
        },
        todasSel(){ return this.detalleLOD.length > 0 && this.detalleLOD.every(d => this.estaSel(d)); },
        algunaSel(){ return this.seleccion.length > 0 && !this.todasSel(); },
        alternarTodas(){
            this.seleccion = this.todasSel() ? [] : this.detalleLOD.map(d => d.idDetLod);
            this.ultimaFila = null;
        },
        filasCategoria(idCat){ return this.detalleLOD.filter(d => d.idCategoria === idCat); },
        categoriaSel(idCat){ const f = this.filasCategoria(idCat); return f.length > 0 && f.every(d => this.estaSel(d)); },
        categoriaParcial(idCat){ const f = this.filasCategoria(idCat); const n = f.filter(d => this.estaSel(d)).length; return n > 0 && n < f.length; },
        alternarCategoria(idCat){
            const ids = this.filasCategoria(idCat).map(d => d.idDetLod);
            this.seleccion = this.categoriaSel(idCat) ? this.seleccion.filter(i => !ids.includes(i)) : [...new Set([...this.seleccion, ...ids])];
        },
        limpiarSeleccion(){ this.seleccion = []; this.ultimaFila = null; },
        aplicarASeleccion(){
            if (!this.lodAplicar) return;
            this.aplicarLOD(this.filasSeleccionadas(), Number(this.lodAplicar));
        },
        quitarASeleccion(){
            this.aplicarLOD(this.filasSeleccionadas(), 0);
        },
        // cambios sin guardar (LOD u observacion distintos de lo ultimo guardado)
        filaCambiada(d){
            const o = this.original[d.idDetLod];
            return !!o && ((Number(d.idLOD) || 0) !== o.l || (d.observacion || '') !== o.o);
        },
        cambiosPendientes(){
            return this.detalleLOD.filter(d => this.filaCambiada(d)).map(d => ({ idDetLod: d.idDetLod, idLOD: d.idLOD, observacion: d.observacion }));
        },
        totalCambios(){ return this.detalleLOD.filter(d => this.filaCambiada(d)).length; },
        hayCambios(){ return edicionBep && this.totalCambios() > 0; },
        async confirmarPerderCambios(){
            if (!this.hayCambios()) return true;
            const n = this.totalCambios();
            return await confirmar('Tienes ' + n + (n == 1 ? ' fila con cambios' : ' filas con cambios') + ' sin guardar. Si continúas, se perderán. ¿Continuar?', { titulo: 'Cambios sin guardar', aceptar: 'Sí, continuar' });
        },
        async elegirEspecialidad(item){
            if (!await this.confirmarPerderCambios()) return;
            this.listaAlcanceLOD(item.id, item.idEspecialidad);
        },
        async salir(){
            if (!await this.confirmarPerderCambios()) return;
            irA('home');
        },
        seleccionarTodo(){
            this.checkAll = false;
            this.especialidadesUncheck.forEach(item => {
                $("#esP_"+item.id).prop("checked", true);
                this.checkEspecialidad(item);
            });
        },
        desmarcarTodo(){
            this.checkAll = true;
            this.especialidadesUncheck.forEach(item => {
                $("#esP_"+item.id).prop("checked", false);
                this.checkEspecialidad(item);
            });
        },
        getEspecialidadesUncheck(){
            this.especialidadesUncheck = this.especialidades.filter(uso => 
                !this.data.some(d => d.idEspecialidad === uso.id)
            );
        },
        async agregarEspecialidades(){
            if (!await this.confirmarPerderCambios()) return;
            this.getEspecialidadesUncheck();
            this.listaAgregarEspecialidad = [];
            $("#modalEspecialidades").modal("show");
        },
        cerrarEspecialidades(){
            this.desmarcarTodo();
            $("#modalEspecialidades").modal("hide");
        },
        checkEspecialidad(item) {
            const index = this.listaAgregarEspecialidad.findIndex(uso => uso.idEspecialidad === item.id);
            if (index !== -1) {
                this.listaAgregarEspecialidad.splice(index, 1);
            } else {
                this.listaAgregarEspecialidad.push({
                    idEspecialidad: item.id,
                    idRevision: RevBepId,
                    idUsuario: usuarioId
                });
            }
            if (this.listaAgregarEspecialidad.length == 0) {
                this.checkAll = true;
            }
        },
        guardarEspecialidadesBEP(){
            if (this.listaAgregarEspecialidad.length == 0) {
                notifyError(null, "Por favor, seleccione una especialidad para guardar."); return;
            }
            loading("init");
            fetch(baseUrl+'APIBEP/PostAgregarEspecialidadBEP', {
                method: 'POST',
                body: JSON.stringify({SDTAgregarEspecialidadBEP: this.listaAgregarEspecialidad}),
                headers:{'Content-Type': 'application/json'},
                redirect: "follow"
            }).then(response => response.json())
            .then((response) => {
                notifySuccess("Especialidades agregados correctamente"); loading("end");
                this.desmarcarTodo();
                this.listaEspecialidadesBep();
                $("#modalEspecialidades").modal("hide");
            }).catch(function(error) {
                notifyError(error, "Error guardar Especialidades !"); loading("end");
            });
        },
        async eliminarEspecialidadBep(item){
            if(!await confirmar("Seguro deseas eliminar Especialidad")) return;
            if (!await this.confirmarPerderCambios()) return;
            loading("init");
            const consultaItem = await fetch(baseUrlT+'EspecialidadBEP/'+item.id, { method: 'GET' });
            const responseItem = await consultaItem.json();
            responseItem.EspBepEstado = false;
            responseItem.EspBepFechaAct = obtenerFechaActual(true);
            responseItem.EspBepUsuarioId = usuarioId;

            fetch(baseUrlT+'EspecialidadBEP/'+item.id, {
                method: 'PUT',
                body: JSON.stringify(responseItem),
                headers:{'Content-Type': 'application/json'},
                redirect: "follow"
            }).then(response => response.json())
            .then((response) => {
                notifySuccess("Especialidad eliminada correctamente!"); loading("end");
                this.listaEspecialidadesBep();
            }).catch(function(error) {
                notifyError(error, "Error al eliminar Especialidad !"); loading("end");
            });
        },
        getCategoriasUncheck() {
            const elementosRegistrados = new Set(
                this.detalleLOD.map(item => item.idElemento)
            );
            
            this.categoriasUncheck = this.categorias
                .map(categoria => {
                    const elementos = categoria.elementos || [];
                    const nuevosElementos = elementos.filter(
                        el => !elementosRegistrados.has(el.id)
                    );

                    return {
                        ...categoria,
                        elementos: nuevosElementos
                    };
                })
                .filter(categoria => categoria.elementos.length > 0);
        },
        /*

        getCategoriasUncheck(){
            const elementosRegistrados = new Set(this.detalleLOD.map(item => item.idElemento));
            this.categoriasUncheck = this.categorias
                .map(categoria => {
                    const nuevosElementos = categoria.elementos.filter(el => !elementosRegistrados.has(el.id));
                    return {
                        ...categoria,
                        elementos: nuevosElementos
                    };
                })
                .filter(categoria => categoria.elementos.length > 0);
        },*/
        agregarElementos(){
            loading("init"); this.categorias = [];
            fetch(baseUrl+'APIBEP/GetListaAlcanceBEP?opcion=categoriaElementos&RevBepId=0&EspId='+this.EspIdActivo, { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    this.categorias = response.SDTListaAlcanceBEP;

                    this.desmarcarElementos();
                    this.getCategoriasUncheck();
                    this.listaAgregarDetalleLOD = [];
                    $("#modalElementos").modal("show"); loading("end");
                }).catch(function(error) {
                    notifyError(error, "Error cargar lista Categorías y Elementos !"); loading("end");
                });
        },
        desmarcarElementos(){
            this.categoriasUncheck.forEach(item => {
                item.elementos.forEach(elemento => {
                    $("#ele_" + elemento.id).prop("checked", false);
                });
                $("#cat_" + item.id).prop("checked", false);
            });
        },
        checkCategoria(item){
            if ($("#cat_" + item.id).is(":checked")) {
                item.show = true;
                item.elementos.forEach(elemento => {
                    $("#ele_" + elemento.id).prop("checked", true);
                    this.listaAgregarDetalleLOD.push({
                        idElemento: elemento.id,
                        idCategoria: item.id,
                        idEspBep: this.EspBepIdActivo,
                        idUsuario: usuarioId
                    });
                });
            } else {
                item.elementos.forEach(elemento => {
                    $("#ele_" + elemento.id).prop("checked", false);
                    const index = this.listaAgregarDetalleLOD.findIndex(ele => ele.idElemento === elemento.id);
                    if (index >= 0) {
                        this.listaAgregarDetalleLOD.splice(index, 1);
                    }
                });
            }
        },
        checkElemento(item, i){
            if ($("#ele_" + i.id).is(":checked")) {
                this.listaAgregarDetalleLOD.push({
                    idElemento: i.id,
                    idCategoria: item.id,
                    idEspBep: this.EspBepIdActivo,
                    idUsuario: usuarioId
                });
            } else {
                const index = this.listaAgregarDetalleLOD.findIndex(ele => ele.idElemento === i.id);
                if (index >= 0) {
                    this.listaAgregarDetalleLOD.splice(index, 1);
                }
            }
            const totalSeleccionados = this.listaAgregarDetalleLOD.filter(ele => ele.idCategoria === item.id).length;
            $("#cat_" + item.id).prop("checked", totalSeleccionados === item.elementos.length);
        },
        checkLOD(item){
            const antes = this.instantanea();
            const valorLOD = $('input[name="lod-'+item.idDetLod+'"]:checked').val();
            if (item.idLOD == valorLOD) {
                $('input[name="lod-'+item.idDetLod+'"]:checked').prop("checked", false);
                item.idLOD = 0;
            }else{
                item.idLOD = Number(valorLOD);
            }
            this.recordar(antes);
        },
        agregarDetalleLOD(){
            if (this.listaAgregarDetalleLOD.length == 0) {
                notifyError(null, "Por favor, seleccione al menos un elemento."); return;
            }
            loading("init");
            fetch(baseUrl+'APIBEP/PostAgregarDetalleLOD', {
                method: 'POST',
                body: JSON.stringify({SDTAgregarDetalleLOD: this.listaAgregarDetalleLOD}),
                headers:{'Content-Type': 'application/json'},
                redirect: "follow"
            }).then(response => response.json())
            .then((response) => {
                notifySuccess("Elementos agregados correctamente"); loading("end");
                this.listaAlcanceLOD(this.EspBepIdActivo, this.EspIdActivo, true);
                $("#modalElementos").modal("hide");
            }).catch(function(error) {
                notifyError(error, "Error guardar Elementos !"); loading("end");
            });
        },
        // Guarda solo las filas que cambiaron y NO recarga la tabla: la vista se queda donde estaba.
        guardarDetalleLOD(){
            if (this.guardando) return;
            const cambios = this.detalleLOD.filter(d => this.filaCambiada(d));
            if (cambios.length == 0) { notifySuccess("No hay cambios por guardar"); return; }
            const enviados = {};
            cambios.forEach(item => {
                item.idUsuario = usuarioId;
                enviados[item.idDetLod] = { l: Number(item.idLOD) || 0, o: item.observacion || '' };
            });
            this.guardando = true;
            loading("init");
            fetch(baseUrl+'APIBEP/PostGuardarDetalleLOD', {
                method: 'POST',
                body: JSON.stringify({SDTListaAlcanceLOD: cambios}),
                headers:{'Content-Type': 'application/json'},
                redirect: "follow"
            }).then(async (response) => {
                const datos = await response.json().catch(() => ({}));
                if (!response.ok) {
                    const error = new Error(datos.mensaje || datos.message || 'Error al guardar');
                    error.delServidor = !!(datos.mensaje || datos.message);
                    throw error;
                }
                return datos;
            }).then(() => {
                this.original = { ...this.original, ...enviados };   // lo enviado pasa a ser "lo guardado"; lo editado mientras tanto sigue pendiente
                notifySuccess(cambios.length == 1 ? "Se guardó 1 cambio" : "Se guardaron " + cambios.length + " cambios");
            }).catch(function(error) {
                notifyError(error, error && error.delServidor ? error.message : "Error guardar Alcance !");
            }).finally(() => { this.guardando = false; loading("end"); });
        },
        async eliminarDetalleLOD(id, index){
            if(!await confirmar("Seguro deseas eliminar Elemento?")) return;

            loading("init");            
            fetch(baseUrl+'APIBEP/PostActualizarDetalleLOD', {
                method: 'POST',
                body: JSON.stringify({DetLodId: id, UsuarioId: usuarioId}),
                headers:{'Content-Type': 'application/json'},
                redirect: "follow"
            }).then(response => response.json())
            .then((response) => {
                notifySuccess("Elemento eliminado correctamente!"); loading("end");
                this.detalleLOD.splice(index, 1);
                this.seleccion = this.seleccion.filter(i => i !== id);
                this.ultimaFila = null;
            }).catch(function(error) {
                notifyError(error, "Error al eliminar Elemento !"); loading("end");
            });
        },
        buscarParametroLOI(){
            $("#parametros").select2({
                dropdownParent: $("#modalDetalleLOI"),
                placeholder: "Seleccione o agregue nuevos parámetros",
                tags: true,
                ajax: {
                    url: baseUrl + 'APIBEP/GetListaAlcanceBEP',
                    dataType: 'json',
                    delay: 250,
                    data: function (params) {
                        return {
                            opcion: 'parametroLOI',
                            parametro: params.term
                        };
                    },
                    processResults: function (data) {
                        return {
                            results: data.SDTListaAlcanceBEP.map(item => ({
                                id: item.id,
                                text: item.nombre
                            }))
                        };
                    },
                    cache: false
                }
            });
        },
        agregarDetalleLOI(item){
            this.DetLodIdActivo = item.idDetLod;
            $("#parametros").empty();
            if(item.parametrosLOI){
                item.parametrosLOI.forEach(param => {
                    const option = new Option(param.nombreParLoi, param.idParLoi, true, true);
                    $("#parametros").append(option);
                });
            }
            this.buscarParametroLOI();
            $("#modalDetalleLOI").modal("show");
        },
        guardarDetalleLOI(){
            this.listaAgregarDetalleLOI = [];
            let datosSeleccionados = $('#parametros').select2('data');
            /*
            if (datosSeleccionados.length == 0) {
                notifyError(null, "Seleccione al menos un parámetro !"); return;
            }*/
            datosSeleccionados.forEach(item => {
                this.listaAgregarDetalleLOI.push(
                    {
                        ParLoiId: item.id == item.text ? 0 : item.id,
                        ParLoiNombre: item.text,
                        DetLodId: this.DetLodIdActivo,
                        RevBepId: RevBepId,
                        UsuarioId: usuarioId
                    }
                )
            });

            loading("init");
            fetch(baseUrl+'APIBEP/PostAgregarDetalleLOI', {
                method: 'POST',
                body: JSON.stringify({SDTAgregarDetalleLOI: this.listaAgregarDetalleLOI, DetLodId: this.DetLodIdActivo}),
                headers:{'Content-Type': 'application/json'},
                redirect: "follow"
            }).then(response => response.json())
            .then((response) => {
                notifySuccess("Parámetros LOI guardados correctamente"); loading("end");
                $("#modalDetalleLOI").modal("hide");
                this.listaAlcanceLOD(this.EspBepIdActivo, this.EspIdActivo, true);
            }).catch(function(error) {
                notifyError(error, "Error guardar Parámetros LOI !"); loading("end");
            });
        },
        crearPlantilla(){
            this.Plantilla.PlaBepNombre = "";
            $("#modalPlantilla").modal("show");
        },
        guardarPlantilla(){
            if (this.Plantilla.PlaBepNombre.trim() == "") {
                notifyError(null, "Por favor, ingrese un nombre a la Plantilla."); return;
            }

            loading("init");
            fetch(baseUrl+'APIBEP/PostGuardarPlantilla', {
                method: 'POST',
                body: JSON.stringify({SDTGuardarPlantilla: this.Plantilla}),
                headers:{'Content-Type': 'application/json'},
                redirect: "follow"
            }).then(response => response.json())
            .then((response) => {
                notifySuccess("Plantilla guardada correctamente"); loading("end");
                $("#modalPlantilla").modal("hide");
            }).catch(function(error) {
                notifyError(error, "Error guardar Plantilla BEP !"); loading("end");
            });
        }
    }
}