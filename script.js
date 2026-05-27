// --- DESTRUIDOR DE CACHE (Garante que o celular pegue o código novo) ---
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(function(registrations) {
        for(let registration of registrations) {
            registration.unregister();
        }
    });
}

// --- CONVERSOR BLINDADO PARA LEITURA DE QUALQUER TECLADO MOBILE ---
function converterParaNumero(idElemento) {
    const input = document.getElementById(idElemento);
    if (!input) return 0;
    
    let valorStr = input.value;
    if (!valorStr || typeof valorStr !== 'string') return 0;
    
    valorStr = valorStr.trim();
    if (valorStr === '') return 0;

    // Se o usuário digitar um valor com muitas casas (ex: BR: 1.000,50 ou US: 1,000.50)
    // Vamos encontrar qual é o verdadeiro divisor decimal.
    const lastComma = valorStr.lastIndexOf(',');
    const lastDot = valorStr.lastIndexOf('.');
    const lastSeparator = Math.max(lastComma, lastDot);

    if (lastSeparator !== -1) {
        // Separa a parte inteira da parte decimal
        let wholePart = valorStr.substring(0, lastSeparator).replace(/[.,]/g, '');
        let decimalPart = valorStr.substring(lastSeparator + 1).replace(/[.,]/g, '');
        valorStr = wholePart + '.' + decimalPart;
    } else {
        // Se não tem ponto nem vírgula, limpa tudo que não for número
        valorStr = valorStr.replace(/[^\d]/g, '');
    }

    const numeroFinal = parseFloat(valorStr);
    return isNaN(numeroFinal) ? 0 : numeroFinal;
}

// Inicialização segura do Banco de Dados local e Metas
if (!localStorage.getItem('driverflux_db')) {
    localStorage.setItem('driverflux_db', JSON.stringify({}));
}
if (!localStorage.getItem('driverflux_custokm_v2')) {
    const padraoCusto = { 
        precoComb: 5.50, consumo: 10, pneusValor: 1600, fipe: 50000, 
        depPorcentagem: 10, financiamento: 800, manutencao: 300, documento: 250, outros: 100 
    };
    localStorage.setItem('driverflux_custokm_v2', JSON.stringify(padraoCusto));
}
if (!localStorage.getItem('cpma_meta_mensal')) {
    localStorage.setItem('cpma_meta_mensal', '6000'); 
}

// --- ENGENHARIA DE AUTENTICAÇÃO POR PIN VOLÁTIL ---
function verificarAutenticacaoESessao() {
    const pinSalvo = localStorage.getItem('cpma_user_pin');
    const sessaoAtiva = sessionStorage.getItem('cpma_sessao_valida');
    
    const telaLogin = document.getElementById('tela-login');
    const conteudoApp = document.getElementById('conteudo-app');
    const inputPin = document.getElementById('login-pin');
    const erroDiv = document.getElementById('login-erro');

    erroDiv.classList.add('hidden');
    inputPin.value = '';

    if (sessaoAtiva === 'true') {
        telaLogin.classList.add('hidden');
        conteudoApp.classList.remove('hidden');
        carregarDadosDaData();
        return;
    }

    telaLogin.classList.remove('hidden');
    conteudoApp.classList.add('hidden');

    if (!pinSalvo) {
        document.getElementById('login-titulo').innerText = "Cadastrar Novo PIN";
        document.getElementById('login-subtitulo').innerText = "Crie um código numérico para proteger seus dados";
        document.getElementById('login-label-input').innerText = "Crie um PIN (Apenas Números)";
        document.getElementById('btn-login-submit').innerText = "Salvar e Entrar";
        inputPin.placeholder = "Ex: 1234";
    } else {
        document.getElementById('login-titulo').innerText = "Acessar o Painel";
        document.getElementById('login-subtitulo').innerText = "Introduza o seu código para continuar";
        document.getElementById('login-label-input').innerText = "Digite seu PIN";
        document.getElementById('btn-login-submit').innerText = "Confirmar PIN";
        inputPin.placeholder = "••••";
    }
}

function gerenciarAutenticacaoPIN(event) {
    event.preventDefault();
    const pinSalvo = localStorage.getItem('cpma_user_pin');
    const inputPinValor = document.getElementById('login-pin').value.trim();
    const erroDiv = document.getElementById('login-erro');

    if (!/^\d+$/.test(inputPinValor)) {
        erroDiv.innerText = "O PIN deve conter apenas números.";
        erroDiv.classList.remove('hidden');
        return;
    }

    if (!pinSalvo) {
        if (inputPinValor.length < 4) {
            erroDiv.innerText = "Por segurança, crie um PIN com no mínimo 4 dígitos.";
            erroDiv.classList.remove('hidden');
            return;
        }
        localStorage.setItem('cpma_user_pin', inputPinValor);
        sessionStorage.setItem('cpma_sessao_valida', 'true');
        verificarAutenticacaoESessao();
    } else {
        if (inputPinValor === pinSalvo) {
            sessionStorage.setItem('cpma_sessao_valida', 'true');
            verificarAutenticacaoESessao();
        } else {
            erroDiv.innerText = "PIN incorreto. Tente novamente.";
            erroDiv.classList.remove('hidden');
        }
    }
}

function ejecutarLogout() {
    if (confirm("Deseja bloquear o aplicativo manualmente agora?")) {
        sessionStorage.removeItem('cpma_sessao_valida');
        verificarAutenticacaoESessao();
    }
}

let abaAtiva = 'cronometro';
let timerId = null;
let totalSegundos = 0;
let cronometroRodando = false;
const KM_MES_BASE = 5000;

// Configuração da Data Corrente
const hoje = new Date();
const ano = hoje.getFullYear();
const mes = String(hoje.getMonth() + 1).padStart(2, '0');
const dia = String(hoje.getDate()).padStart(2, '0');
document.getElementById('input-data').value = `${ano}-${mes}-${dia}`;

function switchTab(tabName) {
    abaAtiva = tabName;
    
    ['cronometro', 'diario', 'semanal', 'mensal', 'custokm', 'backup'].forEach(name => {
        let btn = document.getElementById(`btn-${name}`);
        if (btn) {
            if (name === 'custokm') {
                btn.className = "flex-1 min-w-[70px] py-2 text-[11px] font-black rounded-lg text-blue-600 bg-blue-50 hover:bg-blue-100 transition-all";
            } else if (name === 'backup') {
                btn.className = "flex-1 min-w-[70px] py-2 text-[11px] font-black rounded-lg text-purple-600 bg-purple-50 hover:bg-purple-100 transition-all";
            } else {
                btn.className = "flex-1 min-w-[70px] py-2 text-[11px] font-black rounded-lg text-gray-500 hover:bg-gray-50 transition-all";
            }
        }
    });
    
    document.getElementById('aba-cronometro').classList.add('hidden');
    document.getElementById('aba-custo-km').classList.add('hidden');
    document.getElementById('aba-backup').classList.add('hidden');
    document.getElementById('painel-financeiro').classList.add('hidden');

    if(tabName === 'custokm') {
        document.getElementById('btn-custokm').className = "flex-1 min-w-[70px] py-2 text-[11px] font-black rounded-lg bg-blue-600 text-white transition-all";
        document.getElementById('aba-custo-km').classList.remove('hidden');
        carregarValoresCustoKm();
        return;
    } else if(tabName === 'backup') {
        document.getElementById('btn-backup').className = "flex-1 min-w-[70px] py-2 text-[11px] font-black rounded-lg bg-purple-600 text-white transition-all";
        document.getElementById('aba-backup').classList.remove('hidden');
        return;
    } else if(tabName === 'cronometro') {
        document.getElementById('btn-cronometro').className = "flex-1 min-w-[70px] py-2 text-[11px] font-black rounded-lg bg-slate-900 text-white transition-all";
        document.getElementById('aba-cronometro').classList.remove('hidden');
        return;
    } else {
        document.getElementById(`btn-${tabName}`).className = "flex-1 min-w-[70px] py-2 text-[11px] font-black rounded-lg bg-slate-900 text-white transition-all";
        document.getElementById('painel-financeiro').classList.remove('hidden');
    }

    const secaoInput = document.getElementById('secao-inputs');
    if (tabName === 'diario') {
        secaoInput.classList.remove('hidden');
        document.getElementById('label-fat-principal').innerText = "Faturamento do Dia";
        document.getElementById('label-desp-principal').innerText = "Despesas Diárias (Com Custo de KM)";
        document.getElementById('label-saldo-principal').innerText = "Saldo Líquido Real";
        document.getElementById('titulo-metricas').innerText = "Métricas Detalhadas (Dia)";
    } else if (tabName === 'semanal') {
        secaoInput.classList.add('hidden');
        document.getElementById('label-fat-principal').innerText = "Faturamento (7 dias)";
        document.getElementById('label-desp-principal').innerText = "Despesas (7 dias acumuladas)";
        document.getElementById('label-saldo-principal').innerText = "Saldo Líquido (7 dias)";
        document.getElementById('titulo-metricas').innerText = "Métricas Acumuladas (7 Dias)";
    } else {
        secaoInput.classList.add('hidden');
        document.getElementById('label-fat-principal').innerText = "Faturamento (30 dias)";
        document.getElementById('label-desp-principal').innerText = "Despesas (30 dias acumuladas)";
        document.getElementById('label-saldo-principal').innerText = "Saldo Líquido (30 dias)";
        document.getElementById('titulo-metricas').innerText = "Métricas Acumuladas (30 Dias)";
    }

    processarCalculos();
}

// --- CRONÔMETRO EXCLUSIVO ---
function alternarCronometro() {
    const btnPlay = document.getElementById('btn-cronometro-play');
    const btnStop = document.getElementById('btn-cronometro-stop');
    const txtStatus = document.getElementById('cronometro-status');

    if (!cronometroRodando) {
        cronometroRodando = true;
        btnPlay.innerText = "Pausar Sessão";
        btnPlay.className = "col-span-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-black py-3 rounded-xl transition-colors uppercase tracking-wider";
        btnStop.removeAttribute('disabled');
        txtStatus.innerText = "Status: Online e Trabalhando";
        
        timerId = setInterval(() => {
            totalSegundos++;
            atualizarDisplayCronometro();
        }, 1000);
    } else {
        cronometroRodando = false;
        btnPlay.innerText = "Retornar (Continuar)";
        btnPlay.className = "col-span-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black py-3 rounded-xl transition-colors uppercase tracking-wider";
        txtStatus.innerText = "Status: Pausado temporariamente";
        clearInterval(timerId);
    }
}

function pararEGravarCronometro() {
    cronometroRodando = false;
    clearInterval(timerId);
    
    const horasDecimais = totalSegundos / 3600;
    const dataSel = document.getElementById('input-data').value;

    if (totalSegundos > 0) {
        const confimaGravação = confirm(`⏱️ Deseja registrar as ${horasDecimais.toFixed(2)}h acumuladas no faturamento do dia de hoje (${dataSel})?`);
        if (confimaGravação) {
            document.getElementById('input-tempo').value = horasDecimais.toFixed(2);
            salvarEDispararCalculo();
            alert("✅ Tempo online sincronizado e salvo com sucesso no Painel Diário!");
        }
    }

    resetarVisorCronometro();
}

function resetarVisorCronometro() {
    cronometroRodando = false;
    clearInterval(timerId);
    totalSegundos = 0;
    
    const btnPlay = document.getElementById('btn-cronometro-play');
    const btnStop = document.getElementById('btn-cronometro-stop');
    const txtStatus = document.getElementById('cronometro-status');

    btnPlay.innerText = "Iniciar Tempo Online";
    btnPlay.className = "col-span-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black py-3 rounded-xl transition-colors uppercase tracking-wider";
    btnStop.setAttribute('disabled', 'true');
    txtStatus.innerText = "Status: Desconectado";
    
    document.getElementById('cronometro-display').innerText = "00:00:00";
}

function atualizarDisplayCronometro() {
    const hrs = Math.floor(totalSegundos / 3600);
    const mins = Math.floor((totalSegundos % 3600) / 60);
    const secs = totalSegundos % 60;
    
    document.getElementById('cronometro-display').innerText = 
        `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// --- CUSTO DE KM E META ---
function carregarValoresCustoKm() {
    let dados = {};
    try {
        dados = JSON.parse(localStorage.getItem('driverflux_custokm_v2')) || {};
    } catch(e) {}

    document.getElementById('ckm-preco-comb').value = dados.precoComb !== undefined ? dados.precoComb : '';
    document.getElementById('ckm-consumo').value = dados.consumo !== undefined ? dados.consumo : '';
    document.getElementById('ckm-pneus-valor').value = dados.pneusValor !== undefined ? dados.pneusValor : '';
    document.getElementById('ckm-fipe').value = dados.fipe !== undefined ? dados.fipe : '';
    document.getElementById('ckm-dep-porcentagem').value = dados.depPorcentagem !== undefined ? dados.depPorcentagem : '';
    document.getElementById('ckm-financiamento').value = dados.financiamento !== undefined ? dados.financiamento : '';
    document.getElementById('ckm-manutencao').value = dados.manutencao !== undefined ? dados.manutencao : '';
    document.getElementById('ckm-documento').value = dados.documento !== undefined ? dados.documento : '';
    document.getElementById('ckm-outros').value = dados.outros !== undefined ? dados.outros : '';
    
    document.getElementById('ckm-meta-mensal').value = localStorage.getItem('cpma_meta_mensal') || 6000;
    
    calcularCustoKmBasico();
}

function salvarMetaMensal() {
    const meta = converterParaNumero('ckm-meta-mensal');
    localStorage.setItem('cpma_meta_mensal', meta);
    processarCalculos(); 
}

function calcularCustoKmBasico() {
    const precoComb = converterParaNumero('ckm-preco-comb');
    const consumo = converterParaNumero('ckm-consumo') || 1; // Evita que seja zero
    const pneusValor = converterParaNumero('ckm-pneus-valor');
    const fipe = converterParaNumero('ckm-fipe');
    const depPorcentagem = converterParaNumero('ckm-dep-porcentagem');
    const financiamento = converterParaNumero('ckm-financiamento');
    const manutencao = converterParaNumero('ckm-manutencao');
    const documento = converterParaNumero('ckm-documento');
    const outros = converterParaNumero('ckm-outros');

    const novoCusto = { precoComb, consumo, pneusValor, fipe, depPorcentagem, financiamento, manutencao, documento, outros };
    localStorage.setItem('driverflux_custokm_v2', JSON.stringify(novoCusto));

    const custoCombustivelPorKm = precoComb / consumo;
    const custoPneuPorKm = pneusValor / 40000;
    document.getElementById('ckm-pneus-calculado').value = `R$ ${custoPneuPorKm.toFixed(3)} / KM`;

    const depreciacaoDinheiroAoAno = fipe * (depPorcentagem / 100);
    const depreciacaoMensal = depreciacaoDinheiroAoAno / 12;

    const totalFixosMensais = financiamento + manutencao + documento + outros + depreciacaoMensal;
    const custosFixosPorKm = totalFixosMensais / KM_MES_BASE;
    
    const custoTotalPorKm = custoCombustivelPorKm + custoPneuPorKm + custosFixosPorKm;
    document.getElementById('txt-custo-km-real').innerText = `R$ ${custoTotalPorKm.toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    return custoTotalPorKm;
}

function obterCustoKmSalvo() {
    let dados = null;
    try {
        dados = JSON.parse(localStorage.getItem('driverflux_custokm_v2'));
    } catch(e){}
    if (!dados) return 0.60;
    
    const pComb = parseFloat(dados.precoComb) || 0;
    const cons = parseFloat(dados.consumo) || 1;
    const pneus = parseFloat(dados.pneusValor) || 0;
    const fipe = parseFloat(dados.fipe) || 0;
    const dep = parseFloat(dados.depPorcentagem) || 0;
    
    const fin = parseFloat(dados.financiamento) || 0;
    const man = parseFloat(dados.manutencao) || 0;
    const doc = parseFloat(dados.documento) || 0;
    const out = parseFloat(dados.outros) || 0;

    const custoCombustivelPorKm = pComb / cons;
    const custoPneuPorKm = pneus / 40000;
    const depreciacaoMensal = (fipe * (dep / 100)) / 12;
    
    const totalFixosMensais = fin + man + doc + out + depreciacaoMensal;
    return custoCombustivelPorKm + custoPneuPorKm + (totalFixosMensais / KM_MES_BASE);
}

// --- LANÇAMENTOS DO BANCO DE DADOS ---
function carregarDadosDaData() {
    let db = {};
    try {
        db = JSON.parse(localStorage.getItem('driverflux_db')) || {};
    } catch(e) {}
    
    // Corretor de falha da Data: se o celular zerar a data, forçamos o dia de hoje
    let dataSelecionada = document.getElementById('input-data').value;
    if (!dataSelecionada) {
        const h = new Date();
        dataSelecionada = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
        document.getElementById('input-data').value = dataSelecionada;
    }

    if (db[dataSelecionada]) {
        document.getElementById('input-faturamento').value = db[dataSelecionada].fat !== undefined ? db[dataSelecionada].fat : '';
        document.getElementById('input-despesas').value = db[dataSelecionada].desp !== undefined ? db[dataSelecionada].desp : '';
        document.getElementById('input-viagens').value = db[dataSelecionada].viagens !== undefined ? db[dataSelecionada].viagens : '';
        document.getElementById('input-tempo').value = db[dataSelecionada].tempo !== undefined ? db[dataSelecionada].tempo : '';
        document.getElementById('input-km').value = db[dataSelecionada].km !== undefined ? db[dataSelecionada].km : '';
    } else {
        document.getElementById('input-faturamento').value = '';
        document.getElementById('input-despesas').value = '';
        document.getElementById('input-viagens').value = '';
        document.getElementById('input-tempo').value = '';
        document.getElementById('input-km').value = '';
    }
    processarCalculos();
}

function salvarEDispararCalculo() {
    let db = {};
    try {
        db = JSON.parse(localStorage.getItem('driverflux_db')) || {};
    } catch(e) {}
    
    let dataSelecionada = document.getElementById('input-data').value;
    if (!dataSelecionada) {
        const h = new Date();
        dataSelecionada = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
        document.getElementById('input-data').value = dataSelecionada;
    }

    db[dataSelecionada] = {
        fat: converterParaNumero('input-faturamento'),
        desp: converterParaNumero('input-despesas'),
        viagens: converterParaNumero('input-viagens'),
        tempo: converterParaNumero('input-tempo'),
        km: converterParaNumero('input-km')
    };

    localStorage.setItem('driverflux_db', JSON.stringify(db));
    processarCalculos();
}

function processarCalculos() {
    try {
        let db = {};
        try {
            db = JSON.parse(localStorage.getItem('driverflux_db')) || {};
        } catch(e) {}
        
        let fat = 0, despDireta = 0, viajes = 0, tempo = 0, km = 0;

        if (abaAtiva === 'diario') {
            const dataSel = document.getElementById('input-data').value;
            if (db[dataSel]) {
                fat = parseFloat(db[dataSel].fat) || 0;
                despDireta = parseFloat(db[dataSel].desp) || 0;
                viajes = parseFloat(db[dataSel].viagens) || 0;
                tempo = parseFloat(db[dataSel].tempo) || 0;
                km = parseFloat(db[dataSel].km) || 0;
            }
        } else {
            const diasParaVoltar = abaAtiva === 'semanal' ? 7 : 30;
            const dataReferencia = new Date(document.getElementById('input-data').value + 'T00:00:00');

            for (let i = 0; i < diasParaVoltar; i++) {
                const d = new Date(dataReferencia);
                d.setDate(dataReferencia.getDate() - i);
                
                const aStr = d.getFullYear();
                const mStr = String(d.getMonth() + 1).padStart(2, '0');
                const dStr = String(d.getDate()).padStart(2, '0');
                const chaveData = `${aStr}-${mStr}-${dStr}`;

                if (db[chaveData]) {
                    fat += parseFloat(db[chaveData].fat) || 0;
                    despDireta += parseFloat(db[chaveData].desp) || 0;
                    viajes += parseFloat(db[chaveData].viagens) || 0;
                    tempo += parseFloat(db[chaveData].tempo) || 0;
                    km += parseFloat(db[chaveData].km) || 0;
                }
            }
        }

        const custoPorKmCalculado = obterCustoKmSalvo();
        const despesaInvisivelCarro = km * custoPorKmCalculado;
        const despesaTotalReal = despDireta + despesaInvisivelCarro;

        const saldo = fat - despesaTotalReal;

        const metaMensal = parseFloat(localStorage.getItem('cpma_meta_mensal')) || 6000;
        
        let metaAtual = 0;
        let tituloMeta = "";
        
        if (abaAtiva === 'semanal') {
            metaAtual = (metaMensal / 30) * 7;
            tituloMeta = "🎯 Meta da Semana (7 dias)";
        } else if (abaAtiva === 'mensal') {
            metaAtual = metaMensal;
            tituloMeta = "🎯 Meta do Mês (30 dias)";
        } else {
            metaAtual = metaMensal / 30;
            tituloMeta = "🎯 Meta do Dia (Fracionada)";
        }

        document.getElementById('lbl-titulo-meta').innerText = tituloMeta;
        document.getElementById('lbl-valor-meta-calculada').innerText = `Alvo: R$ ${metaAtual.toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;

        let porcentagemMeta = metaAtual > 0 ? (saldo / metaAtual) * 100 : 0;
        if (porcentagemMeta < 0) porcentagemMeta = 0;
        
        let barraWidth = porcentagemMeta > 100 ? 100 : porcentagemMeta;
        let faltaParaMeta = metaAtual - saldo;
        
        const barraUI = document.getElementById('barra-progresso');
        barraUI.style.width = `${barraWidth}%`;
        
        if (faltaParaMeta > 0) {
            document.getElementById('txt-progresso-falta').innerText = `Falta: R$ ${faltaParaMeta.toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
            document.getElementById('txt-progresso-porcentagem').innerText = `${porcentagemMeta.toFixed(1)}% alcançado`;
            barraUI.className = "bg-amber-400 h-3 rounded-full transition-all duration-700";
            document.getElementById('txt-progresso-porcentagem').className = "font-bold text-amber-600";
        } else {
            document.getElementById('txt-progresso-falta').innerText = `✅ Superado em: R$ ${Math.abs(faltaParaMeta).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
            document.getElementById('txt-progresso-porcentagem').innerText = `${porcentagemMeta.toFixed(1)}% alcançado`;
            barraUI.className = "bg-emerald-500 h-3 rounded-full transition-all duration-700";
            document.getElementById('txt-progresso-porcentagem').className = "font-bold text-emerald-600";
        }

        document.getElementById('txt-faturamento').innerText = `R$ ${fat.toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
        document.getElementById('txt-despesas').innerText = `R$ ${despesaTotalReal.toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
        document.getElementById('txt-saldo').innerText = `R$ ${saldo.toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;

        document.getElementById('m-viagens').innerText = viajes;
        document.getElementById('m-tempo').innerText = `${tempo.toFixed(2)}h`;
        document.getElementById('m-km').innerText = `${km.toFixed(0)} km`;

        const divSegura = (num, den) => (den > 0 ? (num / den).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2}) : "0,00");

        document.getElementById('m-fat-viagem').innerText = `R$ ${divSegura(fat, viajes)}`;
        document.getElementById('m-fat-hora').innerText = `R$ ${divSegura(fat, tempo)}`;
        document.getElementById('m-fat-km').innerText = `R$ ${divSegura(fat, km)}`;

        document.getElementById('m-custo-viagem').innerText = `R$ ${divSegura(despesaTotalReal, viajes)}`;
        document.getElementById('m-custo-hora').innerText = `R$ ${divSegura(despesaTotalReal, tempo)}`;
        document.getElementById('m-custo-km').innerText = `R$ ${divSegura(despesaTotalReal, km)}`;

        document.getElementById('m-lucro-viagem').innerText = `R$ ${divSegura(saldo, viajes)}`;
        document.getElementById('m-lucro-hora').innerText = `R$ ${divSegura(saldo, tempo)}`;
        document.getElementById('m-lucro-km').innerText = `R$ ${divSegura(saldo, km)}`;
        
    } catch (erroCrítico) {
        console.error("Falha silenciosa capturada", erroCrítico);
    }
}

function exportarBackupLocal() {
    const backupData = {
        db: JSON.parse(localStorage.getItem('driverflux_db')) || {},
        custokm: JSON.parse(localStorage.getItem('driverflux_custokm_v2')) || {},
        pin: localStorage.getItem('cpma_user_pin') || "",
        metaMensal: localStorage.getItem('cpma_meta_mensal') || "6000",
        version: "1.4",
        exportDate: new Date().toISOString()
    };

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    
    const hoje = new Date();
    const dataFormatada = hoje.getFullYear() + "-" + String(hoje.getMonth() + 1).padStart(2, '0') + "-" + String(hoje.getDate()).padStart(2, '0');
    
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `cpma_backup_${dataFormatada}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
}

async function compartilharBackupNuvem() {
    const backupData = {
        db: JSON.parse(localStorage.getItem('driverflux_db')) || {},
        custokm: JSON.parse(localStorage.getItem('driverflux_custokm_v2')) || {},
        pin: localStorage.getItem('cpma_user_pin') || "",
        metaMensal: localStorage.getItem('cpma_meta_mensal') || "6000",
        version: "1.4",
        exportDate: new Date().toISOString()
    };

    const jsonString = JSON.stringify(backupData, null, 2);
    const hoje = new Date();
    const dataFormatada = hoje.getFullYear() + "-" + String(hoje.getMonth() + 1).padStart(2, '0') + "-" + String(hoje.getDate()).padStart(2, '0');
    const fileName = `cpma_backup_${dataFormatada}.json`;

    const blob = new Blob([jsonString], { type: 'application/json' });
    const file = new File([blob], fileName, { type: 'application/json' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
            await navigator.share({
                files: [file],
                title: 'Backup Meu CPMA',
                text: 'Aqui está o arquivo de backup.'
            });
        } catch (error) {
            if (error.name !== 'AbortError') alert('Erro ao compartilhar: ' + error.message);
        }
    } else {
        alert('Compartilhamento não suportado. Use "Exportar Local".');
    }
}

function importarBackup(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            if (!data.db || typeof data.db !== 'object') throw new Error("Formato inválido.");

            if (confirm("⚠️ Tem certeza que deseja restaurar este backup? Todos os seus dados atuais serão substituídos.")) {
                localStorage.setItem('driverflux_db', JSON.stringify(data.db));
                if (data.custokm) localStorage.setItem('driverflux_custokm_v2', JSON.stringify(data.custokm));
                if (data.pin) localStorage.setItem('cpma_user_pin', data.pin);
                if (data.metaMensal) {
                    localStorage.setItem('cpma_meta_mensal', data.metaMensal);
                } else if (data.meta) {
                    localStorage.setItem('cpma_meta_mensal', String(parseFloat(data.meta) * 30));
                }
                alert("✅ Backup restaurado com sucesso!");
                window.location.reload();
            }
        } catch (error) {
            alert("❌ Erro ao restaurar: " + error.message);
        }
    };
    reader.readAsText(file);
}

window.onload = function() {
    verificarAutenticacaoESessao();
};