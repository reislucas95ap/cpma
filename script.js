// Inicialização do Banco de Dados local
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

// --- ENGENHARIA DE AUTENTICAÇÃO POR PIN VOLÁTIL ---
function verificarAutenticacaoESessao() {
    const pinSalvo = localStorage.getItem('cpma_user_pin');
    // sessionStorage garante que o login expire sempre que a aba/app for fechado
    const sessaoAtiva = sessionStorage.getItem('cpma_sessao_valida');
    
    const telaLogin = document.getElementById('tela-login');
    const conteudoApp = document.getElementById('conteudo-app');
    const inputPin = document.getElementById('login-pin');
    const erroDiv = document.getElementById('login-erro');

    erroDiv.classList.add('hidden');
    inputPin.value = '';

    // Se a sessão estiver ativa nesta execução da janela, libera acesso direto
    if (sessaoAtiva === 'true') {
        telaLogin.classList.add('hidden');
        conteudoApp.classList.remove('hidden');
        carregarDadosDaData();
        return;
    }

    // Caso contrário, bloqueia a tela e exige autenticação
    telaLogin.classList.remove('hidden');
    conteudoApp.classList.add('hidden');

    if (!pinSalvo) {
        // Primeiro Acesso Geral
        document.getElementById('login-titulo').innerText = "Cadastrar Novo PIN";
        document.getElementById('login-subtitulo').innerText = "Crie um código numérico para proteger seus dados";
        document.getElementById('login-label-input').innerText = "Crie um PIN (Apenas Números)";
        document.getElementById('btn-login-submit').innerText = "Salvar e Entrar";
        inputPin.placeholder = "Ex: 1234";
    } else {
        // Retorno ou Nova Inicialização do App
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

// Variáveis globais do painel principal
let abaAtiva = 'cronometro';
let timerId = null;
let totalSegundos = 0;
let cronometroRodando = false;
const KM_MES_BASE = 5000;

// Configuração da data inicial do formulário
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

// --- SISTEMA DE CRONÔMETRO EXCLUSIVO ---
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

// Vincula o resetar visor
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

// --- ENGENHARIA DE CUSTO DE KM ---
function carregarValoresCustoKm() {
    const dados = JSON.parse(localStorage.getItem('driverflux_custokm_v2'));
    document.getElementById('ckm-preco-comb').value = dados.precoComb;
    document.getElementById('ckm-consumo').value = dados.consumo;
    document.getElementById('ckm-pneus-valor').value = dados.pneusValor;
    document.getElementById('ckm-fipe').value = dados.fipe;
    document.getElementById('ckm-dep-porcentagem').value = dados.depPorcentagem;
    document.getElementById('ckm-financiamento').value = dados.financiamento;
    document.getElementById('ckm-manutencao').value = dados.manutencao;
    document.getElementById('ckm-documento').value = dados.documento;
    document.getElementById('ckm-outros').value = dados.outros;
    calcularCustoKmBasico();
}

function calcularCustoKmBasico() {
    const precoComb = parseFloat(document.getElementById('ckm-preco-comb').value) || 0;
    const consumo = parseFloat(document.getElementById('ckm-consumo').value) || 1;
    const pneusValor = parseFloat(document.getElementById('ckm-pneus-valor').value) || 0;
    const fipe = parseFloat(document.getElementById('ckm-fipe').value) || 0;
    const depPorcentagem = parseFloat(document.getElementById('ckm-dep-porcentagem').value) || 0;
    const financiamento = parseFloat(document.getElementById('ckm-financiamento').value) || 0;
    const manutencao = parseFloat(document.getElementById('ckm-manutencao').value) || 0;
    const documento = parseFloat(document.getElementById('ckm-documento').value) || 0;
    const outros = parseFloat(document.getElementById('ckm-outros').value) || 0;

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

function obtenerCustoKmSalvo() {
    const dados = JSON.parse(localStorage.getItem('driverflux_custokm_v2'));
    if (!dados) return 0.60;
    
    const custoCombustivelPorKm = dados.precoComb / (dados.consumo || 1);
    const custoPneuPorKm = dados.pneusValor / 40000;
    const depreciacaoMensal = (dados.fipe * ((dados.depPorcentagem || 0) / 100)) / 12;
    
    const totalFixosMensais = (dados.financiamento || 0) + dados.manutencao + dados.documento + dados.outros + depreciacaoMensal;
    return custoCombustivelPorKm + custoPneuPorKm + (totalFixosMensais / KM_MES_BASE);
}

// --- BANCO DE DADOS LOCAL E CÁLCULOS ---
function carregarDadosDaData() {
    const db = JSON.parse(localStorage.getItem('driverflux_db'));
    const dataSelecionada = document.getElementById('input-data').value;

    if (!dataSelecionada) return;

    if (db[dataSelecionada]) {
        document.getElementById('input-faturamento').value = db[dataSelecionada].fat || '';
        document.getElementById('input-despesas').value = db[dataSelecionada].desp || '';
        document.getElementById('input-viagens').value = db[dataSelecionada].viagens || '';
        document.getElementById('input-tempo').value = db[dataSelecionada].tempo || '';
        document.getElementById('input-km').value = db[dataSelecionada].km || '';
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
    const db = JSON.parse(localStorage.getItem('driverflux_db'));
    const dataSelecionada = document.getElementById('input-data').value;

    if (!dataSelecionada) return;

    db[dataSelecionada] = {
        fat: parseFloat(document.getElementById('input-faturamento').value) || 0,
        desp: parseFloat(document.getElementById('input-despesas').value) || 0,
        viagens: parseInt(document.getElementById('input-viagens').value) || 0,
        tempo: parseFloat(document.getElementById('input-tempo').value) || 0,
        km: parseFloat(document.getElementById('input-km').value) || 0
    };

    localStorage.setItem('driverflux_db', JSON.stringify(db));
    processarCalculos();
}

function processarCalculos() {
    const db = JSON.parse(localStorage.getItem('driverflux_db'));
    let fat = 0, despDireta = 0, viajes = 0, tempo = 0, km = 0;

    if (abaAtiva === 'diario') {
        const dataSel = document.getElementById('input-data').value;
        if (db[dataSel]) {
            fat = db[dataSel].fat;
            despDireta = db[dataSel].desp;
            viajes = db[dataSel].viagens;
            tempo = db[dataSel].tempo;
            km = db[dataSel].km;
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
                fat += db[chaveData].fat;
                despDireta += db[chaveData].desp;
                viajes += db[chaveData].viagens;
                tempo += db[chaveData].tempo;
                km += db[chaveData].km;
            }
        }
    }

    const custoPorKmCalculado = obterCustoKmSalvo();
    const despesaInvisivelCarro = km * custoPorKmCalculado;
    const despesaTotalReal = despDireta + despesaInvisivelCarro;

    const saldo = fat - despesaTotalReal;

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
}

if ('serviceWorker' in navigator) {
    const swCode = `self.addEventListener('fetch', function(e) {});`;
    const blob = new Blob([swCode], {type: 'application/javascript'});
    navigator.serviceWorker.register(URL.createObjectURL(blob));
}

// --- SISTEMA DE IMPORTAÇÃO E EXPORTAÇÃO DE BACKUP ---
function exportarBackupLocal() {
    const backupData = {
        db: JSON.parse(localStorage.getItem('driverflux_db')) || {},
        custokm: JSON.parse(localStorage.getItem('driverflux_custokm_v2')) || {},
        pin: localStorage.getItem('cpma_user_pin') || "",
        version: "1.0",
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
        version: "1.0",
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
                text: 'Aqui está o arquivo de backup dos meus lançamentos e configurações do CPMA.'
            });
        } catch (error) {
            if (error.name !== 'AbortError') {
                alert('Erro ao compartilhar: ' + error.message);
            }
        }
    } else {
        alert('O compartilhamento direto de arquivos não é suportado pelo seu navegador/dispositivo. Recomendamos usar o botão "Exportar Local" e fazer o upload manual no Google Drive.');
    }
}

function importarBackup(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            
            if (!data.db || typeof data.db !== 'object') {
                throw new Error("Formato de backup inválido. A chave 'db' está ausente ou corrompida.");
            }

            if (confirm("⚠️ Tem certeza que deseja restaurar este backup? Todos os seus dados atuais (lançamentos e configurações de custo) serão substituídos pelos dados do arquivo.")) {
                localStorage.setItem('driverflux_db', JSON.stringify(data.db));
                if (data.custokm) {
                    localStorage.setItem('driverflux_custokm_v2', JSON.stringify(data.custokm));
                }
                if (data.pin) {
                    localStorage.setItem('cpma_user_pin', data.pin);
                }
                
                alert("✅ Backup restaurado com sucesso! O aplicativo será reiniciado.");
                window.location.reload();
            }
        } catch (error) {
            alert("❌ Erro ao ler o arquivo de backup: " + error.message);
        }
    };
    reader.readAsText(file);
}

// Executa o gatilho de validação imediatamente ao renderizar a janela
window.onload = function() {
    verificarAutenticacaoESessao();
};
