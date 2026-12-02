function home() {
    return {
        data: [], buscar: "", cargado: false, revisiones: [], etapas: [],
        // Proyectos (campanas) con sus BEP; el EIR todavia es solo una vista previa (nEir = 0)
        soloBep: usoBep == 'soloBEP', vista: 'proyectos', tab: 'bep', proyectos: [], campanas: [], sel: null, filtro: "",
        pdf: {NombreBep: "", Cliente: "", Proyecto: "", Tipo: "", Categoria: "", Ubicacion: "", Descripcion: "", Revision: "", Etapas: []},
        // ObjetivosProyecto: [], UsosBim: [], Especialides: [], ContactosClave: [], MatrizRaci: [], LeyendaRaci: [], OrganizacionesRaci: [], HitosConstruccion: [], HitosEntregaInformacion: [], FlujoTrabajo: [], EntornoComunDatos: [], EstrategiaReuniones: [], CanalesComunicacion: []
        automatico(){
            if (this.soloBep) { this.vista = 'lista'; this.listaBEP(); return; }   // sin proyectos: la lista de siempre
            this.cargarProyectos();
        },
        /** Proyectos del sistema + todos los BEP; cada BEP se ubica en su proyecto (los que no tienen, en "Sin proyecto") */
        async cargarProyectos(){
            loading("init");
            ProBepId = 0; RevBepId = 0;
            try {
                const [rc, rb] = await Promise.all([
                    fetch(baseUrl+'APIBEP/GetInfoBEP?opcion=proyecto&buscar=', { cache: 'no-store' }).then(r => r.json()),
                    fetch(baseUrl+'APIBEP/GetListaBEP?buscar=', { cache: 'no-store' }).then(r => r.json())
                ]);
                this.campanas = rc.campanas || [];
                this.data = rb.SDTListaBEP || [];
                this.armarProyectos();
                this.cargado = true;
                const abierto = window._proyectoAbierto && this.proyectos.find(x => x.key == window._proyectoAbierto);   // al volver de un BEP o del EIR se retoma el proyecto
                if (abierto) this.abrirProyecto(abierto, window._proyectoTab || 'bep');
            } catch (error) {
                notifyError(error, "Error al cargar los proyectos !"); this.cargado = true;
            }
            loading("end");
        },
        armarProyectos(){
            const clave = (a, b, c) => [a, b, c].join('#');
            const mapa = new Map();
            this.campanas.forEach(c => mapa.set(clave(c.campanaId, c.companiaId, c.clienteId), {key: clave(c.campanaId, c.companiaId, c.clienteId), campanaId: c.campanaId, companiaId: c.companiaId, clienteId: c.clienteId, nombre: c.campanaNombre, beps: []}));
            const sin = {key: 'sin', nombre: 'Sin proyecto', sin: true, beps: []};
            this.data.forEach(b => {
                const k = b.campanaId ? clave(b.campanaId, b.companiaId, b.clienteId) : '';
                if (k && !mapa.has(k)) mapa.set(k, {key: k, nombre: b.proyecto || 'Proyecto', desactivado: true, beps: []});   // proyecto desactivado que aun tiene BEP
                (k ? mapa.get(k) : sin).beps.push(b);
            });
            const lista = [...mapa.values()];
            if (sin.beps.length) lista.push(sin);
            lista.forEach(p => { p.nBep = p.beps.length; p.nEir = 0; });
            this.proyectos = lista;
        },
        proyectosFiltrados(){
            const f = this.filtro.trim().toLowerCase();
            return f ? this.proyectos.filter(p => p.nombre.toLowerCase().includes(f)) : this.proyectos;
        },
        colsProyectos(){
            const chip = (n, txt, cls) => '<span class="badge rounded-pill ' + cls + ' fw-medium px-3 py-2">' + n + ' ' + txt + '</span>';
            return [
                {t: 'Proyecto', render: (x) => '<span class="fw-semibold text-bep">' + bepEsc(x.nombre) + '</span>' + (x.sin ? '<span class="d-block text-body-secondary small">BEP que aún no tienen proyecto</span>' : '') + (x.desactivado ? '<span class="d-block text-body-secondary small">Proyecto desactivado</span>' : '')},
                {t: 'BEP', prioridad: 150, render: (x) => chip(x.nBep, 'BEP', 'bg-primary-subtle text-primary-emphasis')},
                {t: 'EIR', prioridad: 160, render: (x) => chip(x.nEir, 'EIR', 'bg-secondary-subtle text-secondary-emphasis')}
            ];
        },
        /** Botones de la lista de proyectos: Abrir para todos; Editar y Desactivar solo para el administrador */
        accProyectos(){
            const propio = (x) => !x.sin && !x.desactivado;
            const a = { abrir: { fn: (item) => this.abrirProyecto(item), icono: 'folder2-open', titulo: 'Abrir proyecto', cls: 'btn-orange', etiqueta: 'Abrir' } };
            if (rolEmpresa === 'admin') {
                a.editar = { fn: (item) => abrirCrear({kind: 'proyecto', editar: item}), titulo: 'Editar proyecto', visible: propio };
                a.desactivar = { fn: (item) => this.desactivarProyecto(item), titulo: 'Desactivar proyecto', visible: propio };
            }
            return a;
        },
        async desactivarProyecto(p){
            if (!await confirmar("Seguro deseas desactivar el Proyecto ? Sus BEP no se borran.")) return;
            loading("init");
            try {
                const ls = await fetch(baseUrl+'APIConfigBEP/GetListaCampanas?buscar=&estado=true', { cache: 'no-store' }).then(r => r.json());
                const it = (ls.data || []).find(x => x.campanaId == p.campanaId && x.companiaId == p.companiaId && x.clienteId == p.clienteId);
                if (!it) throw new Error('Proyecto no encontrado');
                const r = await fetch(baseUrl+'APIConfigBEP/PostCampanaGuardar', { method: 'POST', body: JSON.stringify({...it, estado: false}), headers: {'Content-Type': 'application/json'} }).then(x => x.json());
                if (!/correctamente/.test(r.mensaje || '')) { loading("end"); notifyError(null, r.mensaje || "No se pudo desactivar"); return; }
                notifySuccess("Proyecto desactivado correctamente !");
                if (this.sel && this.sel.key == p.key) this.volverProyectos();
                await this.cargarProyectos();
            } catch (error) { notifyError(error, "Error al desactivar el proyecto !"); }
            loading("end");
        },
        abrirProyecto(p, tab = 'bep'){
            this.sel = p; this.tab = tab; this.vista = 'proyecto';
            window._proyectoAbierto = p.key; window._proyectoTab = tab;
        },
        volverProyectos(){
            this.vista = 'proyectos'; this.sel = null;
            window._proyectoAbierto = null; window._proyectoTab = 'bep';
        },
        setTab(t){ this.tab = t; window._proyectoTab = t; },
        /** Desde dentro de un proyecto: el BEP o el EIR nace en ese proyecto, sin volver a preguntarlo */
        nuevoEn(kind){
            const p = this.sel;
            if (!p || p.sin) { abrirCrear({kind: kind}); return; }
            const proy = {key: p.key, nombre: p.nombre};
            if (kind == 'bep') nuevoBEP(proy); else abrirEir(proy);
        },
        /** Columnas de la tabla (DataTables, ver js/ui/tablas.js) */
        cols(conProyecto = true){
            const fecha = (nombre, f) => bepEsc(nombre) + '<span class="d-block text-body-secondary small">' + bepEsc(obtenerFechaAmericana(f)) + '</span>';
            const cols = [{t: 'BEP', c: 'nombre', cls: 'fw-semibold text-bep'}];
            if (conProyecto && usoBep != 'soloBEP') cols.push({t: 'Proyecto', c: 'proyecto', prioridad: 300});
            cols.push(
                {t: 'Cliente', c: 'cliente', prioridad: 301},
                {t: 'Revisión', c: 'revision', cls: 'text-nowrap', prioridad: 200},
                {t: 'Etapa', prioridad: 150, render: (x) => '<span class="badge rounded-pill bg-primary-subtle text-primary-emphasis fw-medium px-3 py-2">' + bepEsc(x.etapa) + '</span>'},
                {t: 'Creado', prioridad: 400, render: (x) => fecha(x.personal, x.fechaCreada)},
                {t: 'Actualizado', prioridad: 401, render: (x) => fecha(x.usuario, x.fechaActualizada)}
            );
            return cols;
        },
        listaBEP(){
            if (!this.soloBep) { this.cargarProyectos(); return; }
            loading("init");
            ProBepId = 0; RevBepId = 0;
            fetch(baseUrl+'APIBEP/GetListaBEP?buscar='+this.buscar, { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    this.data = response.SDTListaBEP || []; this.cargado = true; loading("end");
                }).catch(function(error) {
                    notifyError(error, "Error cargar lista BEP !"); this.cargado = true; loading("end");
                });
        },
        verBep(item){
            ProBepId = item.id; RevProId = item.idRevision; RevBepId = item.idEtapa; 
            RevBepIdBase = item.idEtapa; TipoBepId = item.idTipoBep; CampanaNombre = item.proyecto; edicionBep = false;
            CampanaId = item.campanaId || 0; CompaniaId = item.companiaId || 0; ClienteId = item.clienteId || 0;
            irA('bep');
        },
        editarBep(item){
            ProBepId = item.id; RevProId = item.idRevision; RevBepId = item.idEtapa; 
            RevBepIdBase = item.idEtapa; TipoBepId = item.idTipoBep; CampanaNombre = item.proyecto; edicionBep = true;
            CampanaId = item.campanaId || 0; CompaniaId = item.companiaId || 0; ClienteId = item.clienteId || 0;
            irA('bep');
        },
        async eliminarBep(id){
            if(await confirmar("Seguro deseas eliminar BEP")){
                const consultaItem = await fetch(baseUrlT+'ProyectoBEP/'+id, { method: 'GET' });
                const responseItem = await consultaItem.json();
                responseItem.ProBepEstado = false;

                loading("init");
                fetch(baseUrlT+'ProyectoBEP/'+id, {
                    method: 'PUT',
                    body: JSON.stringify(responseItem),
                    headers:{'Content-Type': 'application/json'},
                    redirect: "follow"
                }).then(response => response.json())
                .then((response) => {
                    notifySuccess("BEP eliminado correctamente!"); loading("end");
                    this.listaBEP();
                }).catch(function(error) {
                    notifyError(error, "Error al eliminar BEP !"); loading("end");
                });
            }
        },
        getEtapas(){
            const revision = this.revisiones.find(item => item.id == $("#RevProId").val());
            this.etapas = revision?.etapas ?? [];
        },
        imprimirBep(BepId, nombre){
            loading("init"); ProBepId = BepId;
            fetch(baseUrl+'APIBEP/GetListaRevisionesBEP?ProBepId='+ProBepId+'&ShowFechas=1', { cache: 'no-store' })
                .then(response => response.json())
                .then((response) => {
                    this.revisiones = response.SDTListaRevisionesBEP;
                    this.$nextTick(() => this.getEtapas());
                    $("#bepText").text(nombre);
                    $("#modalRevisiones").modal("show"); loading("end");
                }).catch(function(error) {
                    notifyError(error, "Error cargar lista Revisiones BEP !");
                });
        },
        imprimirRevisionEtapa(RevId = null){
            let etapasIds = [];
            if(RevId == null){
                this.etapas.forEach(item => {
                    etapasIds.push(item.id);
                });
            }else{
                etapasIds.push(RevId);
            }

            loading("init");
            fetch('./pages/reporte/reporte.html')
                .then(response => response.text())
                .then(data => {
                    document.getElementById("contentPDF").innerHTML = data;

                    fetch(baseUrl+'APIBEP/PostReporteBEP', {
                        method: 'POST',
                        body: JSON.stringify({ProBepId: ProBepId, RevProId: $("#RevProId").val(), RevBepIds: etapasIds}),
                        headers:{'Content-Type': 'application/json'},
                        redirect: "follow"
                    })
                    .then(response => response.json())
                    .then((response) => {
                        this.pdf = response;
                        this.$nextTick(() => this.generarPDF());
                        //this.$nextTick(() => this.generarHTML2PDF());
                        loading("end");
                    }).catch(function(error) {
                        notifyError(error, "Error al generar PDF !"); loading("end");
                    });
                });
        },
        generarPDF() {
            const content = document.getElementById('contentPDF').innerHTML;
            let iframe = document.getElementById('iframePDF');
            if (!iframe) {
                iframe = document.createElement('iframe');
                iframe.style.cssText = 'position:absolute;width:0;height:0;border:0';
                iframe.id = 'iframePDF';
                document.body.appendChild(iframe);
            }
            const doc = iframe.contentWindow.document;

            doc.open();
            doc.write(`
                <html>
                    <head>
                        <title>Imprimir Bep</title>
                        <link rel="stylesheet" href="./css/bootstrap.min.css">
                        <link rel="stylesheet" href="./css/reporte.css">
                        <style>
                            @media print {
                                @page { size: A4; margin: 10mm; }
                                body { -webkit-print-color-adjust: exact; margin: 0; }
                            }
                        </style>
                    </head>
                    <body>${content}</body>
                </html>
            `);
            doc.close();

            iframe.onload = () => {
                iframe.contentWindow.focus();
                iframe.contentWindow.print();
            };
        },
        generarHTML2PDF() {
            const element = $("#contentPDF");
            element.css({ display: "block" });
            
            let removedXAttrs = [];
            element.find("*").each(function() {
                const el = $(this);
                $.each(this.attributes, function() {
                    if (this.name.startsWith("x-")) {
                        removedXAttrs.push({
                            element: el,
                            name: this.name,
                            value: this.value
                        });

                        el.removeAttr(this.name);
                    }
                });
            });

            html2pdf().set({
                margin: 10,
                filename: this.pdf.NombreBep+'.pdf',
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: { scale: 2, logging: true, useCORS: true },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
            }).from(element[0]).outputPdf('datauristring').then(pdfDataUri => {
                //element.css({ display: "none" });

                const pdfWindow = $(window.open('', '_blank'));
                $(pdfWindow[0].document.body).css({ margin: 0, padding: 0, overflow: 'hidden', height: '100vh'});

                const $iframe = $("<iframe>", {
                    src: pdfDataUri, width: '100%', height: '100%', frameborder: 0, css: { border: 'none' }
                });

                $(pdfWindow[0].document.body).append($iframe);
                pdfWindow[0].document.title = this.pdf.NombreBep;

                removedXAttrs.forEach(attr => {
                    attr.element.attr(attr.name, attr.value);
                });
            });
            // .from(element[0]).save(); Descargar PDF
        },
        totalElementos(detalleLOD, id){
            return detalleLOD.filter(item => item.CatEleId === id).length;
        },
        totalSubActividades(etapa, id){
            return etapa.MatrizRaci.filter(item => item.ActId === id).length;
        },
        getRolRaci(detalle, orgId){
            if (detalle){
                return detalle
                    .filter(item => item.OrgId === orgId)
                    .sort((a, b) => a.LeyRaciId - b.LeyRaciId);
            }
            return [];
        },
        getInvolucrados(etapa, involucrados){
            if (involucrados != "") {
                let ids = JSON.parse(involucrados);
                return etapa.OrganizacionesRaci
                    .filter(item => ids.includes(item.Id))
                    .map(item => item.Nombre)
                    .join(", ");
            }
            return "";
        }
    }
}