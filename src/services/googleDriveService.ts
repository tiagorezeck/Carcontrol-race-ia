import type { MecanicaflowData } from '@/types/mecanicaflow';
import { initialData } from '@/data/sampleData';

export interface DriveConfig {
  webappUrl: string;
  autoSync: boolean;
  folderName: string;
  lastSyncTimestamp?: number;
  syncStatus?: 'synced' | 'syncing' | 'error' | 'offline';
  currentFileName?: string;
  isReadOnly?: boolean;
  multiUserMerge?: boolean;
  spreadsheetUrl?: string;
  spreadsheetName?: string;
}

export interface DriveFileInfo {
  id: string;
  name: string;
  isRoot: boolean;
  size: number;
  lastUpdated: number;
}

export const STORAGE_DRIVE_CONFIG_KEY = 'carcontrol_drive_config';

export const DEFAULT_DRIVE_CONFIG: DriveConfig = {
  webappUrl: '',
  autoSync: true,
  folderName: 'CarControl_Data',
  lastSyncTimestamp: undefined,
  syncStatus: 'offline',
  currentFileName: 'carcontrol_db.json',
  isReadOnly: false,
  multiUserMerge: true
};

// Obter configurações do localStorage
export const getDriveConfig = (): DriveConfig => {
  if (typeof window === 'undefined') return DEFAULT_DRIVE_CONFIG;
  try {
    const saved = localStorage.getItem(STORAGE_DRIVE_CONFIG_KEY);
    return saved ? { ...DEFAULT_DRIVE_CONFIG, ...JSON.parse(saved) } : DEFAULT_DRIVE_CONFIG;
  } catch {
    return DEFAULT_DRIVE_CONFIG;
  }
};

// Salvar configurações
export const saveDriveConfig = (config: Partial<DriveConfig>): DriveConfig => {
  const current = getDriveConfig();
  const updated = { ...current, ...config };
  localStorage.setItem(STORAGE_DRIVE_CONFIG_KEY, JSON.stringify(updated));
  return updated;
};

// Limpa e formata a URL do WebApp (/exec)
export const cleanWebAppUrl = (rawUrl: string): string => {
  if (!rawUrl) return '';
  let url = rawUrl.trim();
  
  // Remove aspas ou espaços acidentais
  url = url.replace(/^["']|["']$/g, '').trim();

  if (url.endsWith('/dev')) {
    url = url.replace(/\/dev$/, '/exec');
  }
  return url;
};

// Valida a URL e retorna diagnóstico
export const validateWebAppUrl = (rawUrl: string): { isValid: boolean; error?: string; cleanedUrl: string } => {
  const cleanedUrl = cleanWebAppUrl(rawUrl);
  if (!cleanedUrl) {
    return { isValid: false, error: 'Por favor, insira a URL do WebApp do Google Apps Script.', cleanedUrl: '' };
  }

  if (cleanedUrl.includes('/edit') || cleanedUrl.includes('/home/projects/')) {
    return { 
      isValid: false, 
      error: 'Esta é a URL do editor do Google Apps Script. Você deve clicar no botão azul "Implantar" > "Nova implantação" > Tipo "App da Web" e copiar a URL gerada (terminada em /exec).',
      cleanedUrl 
    };
  }

  if (!cleanedUrl.startsWith('https://script.google.com/macros/s/') && !cleanedUrl.startsWith('https://script.googleusercontent.com/')) {
    return {
      isValid: false,
      error: 'A URL informada não parece ser um WebApp válido do Google Apps Script. O formato padrão é: https://script.google.com/macros/s/.../exec',
      cleanedUrl
    };
  }

  return { isValid: true, cleanedUrl };
};

/**
 * Mesclagem inteligente Multi-Usuário (Estilo Power BI / Delta Sync)
 * Preserva novos registros inseridos simultaneamente por múltiplos usuários sem sobrescrever dados.
 */
export const smartMergeMultiUser = (
  local: MecanicaflowData,
  remote: Record<string, unknown>
): MecanicaflowData => {
  if (!remote || typeof remote !== 'object') return local;

  const result: MecanicaflowData = { ...local };

  // Atualização dos contadores operacionais
  if (typeof remote.contadorOS === 'number') {
    result.contadorOS = Math.max(local.contadorOS || 0, remote.contadorOS);
  }
  if (typeof remote.contadorPedidoCompra === 'number') {
    result.contadorPedidoCompra = Math.max(local.contadorPedidoCompra || 0, remote.contadorPedidoCompra);
  }

  // Lista de chaves de entidades principais para mesclagem por ID
  const listKeys: (keyof MecanicaflowData)[] = [
    'clientes', 'carros', 'leads', 'oportunidades', 'ordensServico',
    'fornecedores', 'produtos', 'servicos', 'usuarios', 'contasBancarias',
    'checkIns', 'compromissos', 'vendas', 'compras', 'pedidosCompra',
    'pedidosVenda', 'despesas', 'interacoesCRM', 'cotacoes', 'propostas',
    'movimentacoesCaixa', 'historicoPrecosPecas', 'workflowStages', 'crmStages',
    'planoContas', 'automationRules', 'checklistTemplates', 'templatesChecklist',
    'permissoesPorCargo', 'cotacoesAvulsas'
  ];

  listKeys.forEach((key) => {
    const localList = Array.isArray(result[key]) ? (result[key] as Record<string, unknown>[]) : [];
    const remoteVal = remote[key];
    const remoteList = Array.isArray(remoteVal) ? (remoteVal as Record<string, unknown>[]) : [];

    if (remoteList.length === 0) return;

    if (key === 'planoContas') {
      const existingCodes = new Map(localList.map(item => [item.codigo, item]));
      remoteList.forEach(rItem => {
        if (rItem && rItem.codigo) {
          existingCodes.set(rItem.codigo, { ...(existingCodes.get(rItem.codigo) || {}), ...rItem });
        }
      });
      (result as Record<string, unknown>)[key] = Array.from(existingCodes.values());
    } else {
      const existingMap = new Map(localList.map(item => [item.id, item]));
      remoteList.forEach(rItem => {
        if (rItem && rItem.id) {
          const existing = existingMap.get(rItem.id);
          if (!existing) {
            existingMap.set(rItem.id, rItem);
          } else {
            // Se o item remoto tem um timestamp de atualização mais recente, atualiza o item local
            const localTs = (existing.dataModificacao || existing.dataAtualizacao || existing.data || existing.dataHora) as string | undefined;
            const remoteTs = (rItem.dataModificacao || rItem.dataAtualizacao || rItem.data || rItem.dataHora) as string | undefined;

            if (remoteTs && localTs && new Date(remoteTs) >= new Date(localTs)) {
              existingMap.set(rItem.id, { ...existing, ...rItem });
            } else {
              existingMap.set(rItem.id, { ...rItem, ...existing });
            }
          }
        }
      });
      (result as Record<string, unknown>)[key] = Array.from(existingMap.values());
    }
  });

  if (Array.isArray(remote.origensLead)) {
    const existingOrigens = new Set(result.origensLead || []);
    (remote.origensLead as string[]).forEach((o: string) => {
      if (typeof o === 'string' && !existingOrigens.has(o)) {
        result.origensLead.push(o);
      }
    });
  }

  if (remote.oficinaConfig && typeof remote.oficinaConfig === 'object') {
    result.oficinaConfig = { ...result.oficinaConfig, ...(remote.oficinaConfig as Record<string, unknown>) };
  }
  if (remote.configuracoesInterface && typeof remote.configuracoesInterface === 'object') {
    result.configuracoesInterface = { ...result.configuracoesInterface, ...(remote.configuracoesInterface as Record<string, unknown>) };
  }

  result.ultimoBackup = new Date().toISOString();

  return result;
};

// Helper interno para tratar respostas do Google Apps Script com mensagens amigáveis
const handleScriptResponse = async (response: Response): Promise<Record<string, unknown>> => {
  if (!response.ok) {
    throw new Error(`O servidor do Google respondeu com código HTTP ${response.status}. Verifique se o script foi implantado.`);
  }

  const rawText = await response.text();

  // Se o Google retornou HTML ao invés de JSON, geralmente é página de login / autorização
  if (rawText.trim().startsWith('<!DOCTYPE') || rawText.includes('<html') || rawText.includes('accounts.google.com')) {
    throw new Error(
      'O Google retornou uma página de autorização/login. No Apps Script, certifique-se de configurar a implantação como "App da Web" com:\n1) "Executar como: Eu"\n2) "Quem pode acessar: Qualquer pessoa" (Everyone).'
    );
  }

  try {
    const parsed = JSON.parse(rawText);
    return parsed;
  } catch {
    throw new Error(`Resposta inválida do Google Apps Script: ${rawText.substring(0, 150)}...`);
  }
};

// Enviando estado/banco para o Drive (Push com Smart Merge no Servidor)
export const pushToGoogleDrive = async <T>(
  url: string,
  state: T
): Promise<{ success: boolean; message: string; timestamp: number; mergedData?: T }> => {
  const validation = validateWebAppUrl(url);
  if (!validation.isValid) {
    throw new Error(validation.error);
  }
  const cleanUrl = validation.cleanedUrl;

  const now = Date.now();
  const payloadState = {
    ...(state as object),
    updatedAt: now
  };

  try {
    const response = await fetch(cleanUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'save', data: payloadState }),
      redirect: 'follow'
    });

    const result = await handleScriptResponse(response);
    if (result.status === 'error') {
      throw new Error((result.message as string) || 'Erro retornado pelo script do Google Drive.');
    }

    if (result.spreadsheetUrl) {
      saveDriveConfig({
        webappUrl: cleanUrl,
        lastSyncTimestamp: now,
        syncStatus: 'synced',
        currentFileName: 'carcontrol_db.json',
        isReadOnly: false,
        spreadsheetUrl: result.spreadsheetUrl as string,
        spreadsheetName: (result.spreadsheetName as string) || 'CARCONTROL_DATABASE'
      });
    } else {
      saveDriveConfig({
        webappUrl: cleanUrl,
        lastSyncTimestamp: now,
        syncStatus: 'synced',
        currentFileName: 'carcontrol_db.json',
        isReadOnly: false
      });
    }

    return {
      success: true,
      message: (result.message as string) || 'Dados gravados e consolidados no Google Drive com sucesso!',
      timestamp: now,
      mergedData: result.data as T | undefined
    };
  } catch (err: unknown) {
    saveDriveConfig({ syncStatus: 'error' });
    throw err;
  }
};

// Puxando estado do Drive (Pull)
export const fetchFromGoogleDrive = async <T>(
  url: string,
  fileName?: string
): Promise<T | null> => {
  const validation = validateWebAppUrl(url);
  if (!validation.isValid) {
    throw new Error(validation.error);
  }
  const cleanUrl = validation.cleanedUrl;

  const fetchUrl = fileName
    ? `${cleanUrl}?action=get_file&fileName=${encodeURIComponent(fileName)}`
    : `${cleanUrl}?action=get`;

  try {
    const response = await fetch(fetchUrl, {
      method: 'GET',
      redirect: 'follow'
    });

    const data = await handleScriptResponse(response);

    if (data.status === 'empty') {
      return null;
    }

    if (data.status === 'error') {
      throw new Error((data.message as string) || 'Erro no Google Apps Script.');
    }

    saveDriveConfig({ lastSyncTimestamp: Date.now(), syncStatus: 'synced' });
    return data as T;
  } catch (err: unknown) {
    saveDriveConfig({ syncStatus: 'offline' });
    throw err;
  }
};

// Testa a conectividade com o Apps Script
export const testGoogleDriveConnection = async (
  url: string
): Promise<{ success: boolean; hasDatabase: boolean; message: string; folderName?: string }> => {
  const validation = validateWebAppUrl(url);
  if (!validation.isValid) {
    return { success: false, hasDatabase: false, message: validation.error || 'URL inválida.' };
  }
  const cleanUrl = validation.cleanedUrl;

  try {
    const response = await fetch(`${cleanUrl}?action=ping`, {
      method: 'GET',
      redirect: 'follow'
    });

    const data = await handleScriptResponse(response);

    if (data.status === 'success') {
      if (data.spreadsheetUrl) {
        saveDriveConfig({
          spreadsheetUrl: data.spreadsheetUrl as string,
          spreadsheetName: (data.spreadsheetName as string) || 'CARCONTROL_DATABASE'
        });
      }
      return {
        success: true,
        hasDatabase: Boolean(data.hasDatabase),
        message: (data.message as string) || 'Conexão estabelecida com sucesso!',
        folderName: (data.folder as string) || 'CarControl_Data'
      };
    }

    if (data.status === 'empty') {
      return {
        success: true,
        hasDatabase: false,
        message: 'Conectado ao Google Drive! O banco ainda não foi inicializado nesta conta.'
      };
    }

    if (data.versao || data.clientes || data.ordensServico) {
      return {
        success: true,
        hasDatabase: true,
        message: 'Conectado! Banco de dados existente encontrado no Google Drive.'
      };
    }

    return {
      success: true,
      hasDatabase: false,
      message: (data.message as string) || 'Conexão com o Google Drive ativa!'
    };
  } catch (err: unknown) {
    return {
      success: false,
      hasDatabase: false,
      message: err instanceof Error ? err.message : 'Falha ao conectar com o Google Apps Script.'
    };
  }
};

// Conecta e inicializa o Drive de forma inteligente (Resolve o problema do primeiro acesso)
export const connectAndSyncDrive = async (
  rawUrl: string,
  localData: MecanicaflowData
): Promise<{ success: boolean; message: string; remoteData?: MecanicaflowData }> => {
  const validation = validateWebAppUrl(rawUrl);
  if (!validation.isValid) {
    throw new Error(validation.error);
  }
  const cleanUrl = validation.cleanedUrl;

  // 1. Tenta buscar dados remotos existentes
  const remoteData = await fetchFromGoogleDrive<MecanicaflowData>(cleanUrl);

  if (remoteData && (remoteData.clientes || remoteData.ordensServico || remoteData.versao)) {
    // Banco já existe no Drive -> Mescla com o local
    const merged = smartMergeMultiUser(localData, remoteData as unknown as Record<string, unknown>);
    saveDriveConfig({
      webappUrl: cleanUrl,
      autoSync: true,
      syncStatus: 'synced',
      lastSyncTimestamp: Date.now()
    });

    return {
      success: true,
      message: 'Conectado ao Google Drive! Dados existentes carregados e sincronizados.',
      remoteData: merged
    };
  } else {
    // Banco ainda não existe no Drive -> Envia o banco local atual para inicializar
    const pushResult = await pushToGoogleDrive(cleanUrl, localData);
    saveDriveConfig({
      webappUrl: cleanUrl,
      autoSync: true,
      syncStatus: 'synced',
      lastSyncTimestamp: Date.now()
    });

    return {
      success: true,
      message: 'Conectado ao Google Drive com sucesso! O banco de dados foi inicializado na pasta CarControl_Data da sua conta.',
      remoteData: (pushResult.mergedData as MecanicaflowData) || localData
    };
  }
};

// Criar um Ponto de Restauração (Checkpoint) com data/hora no nome
export const createCheckpointInDrive = async <T>(
  url: string,
  state: T
): Promise<string> => {
  const cleanUrl = cleanWebAppUrl(url);
  if (!cleanUrl) throw new Error('URL do Drive não configurada.');

  const response = await fetch(cleanUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'create_checkpoint', data: state }),
    redirect: 'follow'
  });

  const result = await response.json();
  if (result.status === 'error') throw new Error(result.message);
  return result.fileName;
};

// Listar todos os checkpoints e bancos salvos
export const listDriveFiles = async (url: string): Promise<DriveFileInfo[]> => {
  const cleanUrl = cleanWebAppUrl(url);
  if (!cleanUrl) throw new Error('URL do Drive não configurada.');

  const response = await fetch(`${cleanUrl}?action=list_files`, {
    method: 'GET',
    redirect: 'follow'
  });

  const data = await response.json();
  if (data.status === 'error') throw new Error(data.message);
  return data.files || [];
};

// Define um checkpoint escolhido como Banco Raiz Oficial
export const setDriveFileAsRoot = async <T>(
  url: string,
  fileName: string
): Promise<T> => {
  const cleanUrl = cleanWebAppUrl(url);
  if (!cleanUrl) throw new Error('URL do Drive não configurada.');

  const response = await fetch(cleanUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'set_as_root', fileName }),
    redirect: 'follow'
  });

  const result = await response.json();
  if (result.status === 'error') throw new Error(result.message);

  saveDriveConfig({ currentFileName: 'carcontrol_db.json', isReadOnly: false });
  return result.content as T;
};

// GERA O LINK COMPARTILHÁVEL PARA OUTROS APPS/DISPOSITIVOS
export const createShareableAppUrl = (webappUrl: string): string => {
  if (typeof window === 'undefined') return '';
  const cleanUrl = cleanWebAppUrl(webappUrl);
  const baseUrl = window.location.origin + window.location.pathname;
  return `${baseUrl}?driveUrl=${encodeURIComponent(cleanUrl)}`;
};

/**
 * Envia uma imagem (base64) para o Google Drive em uma subpasta organizada por categoria.
 * Categorias suportadas: 'Comprovantes' | 'Vistorias' | 'Carros' | 'Usuarios' | 'Oficina' | 'Geral'
 * Retorna a URL hospedada direta no Google Drive.
 * Se o Google Drive não estiver conectado ou falhar, retorna o próprio base64 como fallback local.
 */
export async function uploadMediaToGoogleDrive(
  category: 'Comprovantes' | 'Vistorias' | 'Carros' | 'Usuarios' | 'Oficina' | 'Geral',
  base64Data: string,
  fileName?: string,
  mimeType: string = 'image/jpeg'
): Promise<{ url: string; isDriveHosted: boolean; fileId?: string }> {
  if (!base64Data) return { url: '', isDriveHosted: false };

  // Se já for uma URL do Drive ou HTTP, retorna ela mesma
  if (base64Data.startsWith('http://') || base64Data.startsWith('https://')) {
    return { url: base64Data, isDriveHosted: true };
  }

  const config = getDriveConfig();
  if (!config.webappUrl) {
    return { url: base64Data, isDriveHosted: false };
  }

  try {
    const payload = {
      action: 'UPLOAD_MEDIA',
      folderCategory: category,
      base64Data: base64Data,
      fileName: fileName || `${category.toLowerCase()}_${Date.now()}.jpg`,
      mimeType: mimeType
    };

    const response = await fetch(cleanWebAppUrl(config.webappUrl), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      return { url: base64Data, isDriveHosted: false };
    }

    const result = await response.json();
    if (result && result.status === 'success' && result.url) {
      return {
        url: result.url,
        isDriveHosted: true,
        fileId: result.fileId
      };
    }

    return { url: base64Data, isDriveHosted: false };
  } catch (err) {
    console.warn("Falha ao subir imagem para o Google Drive, mantendo arquivo local:", err);
    return { url: base64Data, isDriveHosted: false };
  }
}

/**
 * Código em texto do Google Apps Script configurado especificamente para o CARCONTROL
 * Suporta Banco de Dados em Google Sheets + JSON no Drive + Sincronização Multi-Usuário
 */
export const GOOGLE_APPS_SCRIPT_CODE = `// =========================================================================
// CARCONTROL - ECOSSISTEMA BANCO DE DADOS GOOGLE SHEETS + GOOGLE DRIVE
// Link direto para criar/editar o script: https://script.new ou https://script.google.com
//
// INSTRUÇÕES PASSO A PASSO DE IMPLANTAÇÃO:
// 1. Acesse https://script.new e crie um "Novo Projeto".
// 2. Apague todo o código padrão e COLE este código completo.
// 3. Clique no botão azul "Implantar" (Deploy) > "Nova implantação" (New deployment).
// 4. No ícone de engrenagem, escolha "App da Web" (Web app).
// 5. Configure exatamente assim:
//    - Descrição: CarControl Google Sheets Database API
//    - Executar como: "Eu (seu email)"
//    - Quem pode acessar: "Qualquer pessoa" (Anyone)
// 6. Clique em "Implantar", conceda as permissões do Google e COPIE A URL GERADA (/exec).
// 7. Cole a URL no Carcontrol em: Configurações > Integrações Google Drive.
// =========================================================================

const FOLDER_NAME = "CarControl_Data";
const BACKUP_FOLDER_NAME = "Backups";
const SPREADSHEET_BASE_NAME = "CARCONTROL_DATABASE";
const ROOT_FILE_NAME = "carcontrol_db.json";

function doGet(e) {
  try {
    var params = e ? e.parameter : {};
    var action = params.action || "get";
    var folder = getOrCreateFolder(FOLDER_NAME);

    // Teste de Conectividade / Status do Banco em Google Sheets
    if (action === "ping" || action === "test") {
      var ss = getOrCreateSpreadsheet(folder);
      var rootFiles = folder.getFilesByName(ROOT_FILE_NAME);
      var exists = rootFiles.hasNext();
      
      // Garante configuração de gatilho automático de backup diário
      setupDailyBackupTrigger();

      return jsonResponse({
        status: "success",
        hasDatabase: true,
        folder: FOLDER_NAME,
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        message: "Conexão ativa! Banco em Google Sheets pronto (" + ss.getName() + ")."
      });
    }

    // Listar todos os arquivos e checkpoints no Drive
    if (action === "list_files") {
      var files = folder.getFiles();
      var list = [];
      while (files.hasNext()) {
        var file = files.next();
        var fileName = file.getName();
        list.push({
          id: file.getId(),
          name: fileName,
          isRoot: fileName === ROOT_FILE_NAME,
          size: file.getSize(),
          lastUpdated: file.getLastUpdated().getTime(),
          url: file.getUrl()
        });
      }
      list.sort(function(a, b) { return b.lastUpdated - a.lastUpdated; });
      return jsonResponse({ status: "success", files: list });
    }

    // Buscar um arquivo específico por nome
    if (action === "get_file") {
      var fileName = params.fileName || ROOT_FILE_NAME;
      var files = folder.getFilesByName(fileName);
      if (files.hasNext()) {
        var file = files.next();
        var content = file.getBlob().getDataAsString("UTF-8");
        return ContentService.createTextOutput(content).setMimeType(ContentService.MimeType.JSON);
      } else {
        return jsonResponse({ status: "error", message: "Arquivo não encontrado: " + fileName });
      }
    }

    // Padrão: Buscar banco de dados principal
    var files = folder.getFilesByName(ROOT_FILE_NAME);
    if (files.hasNext()) {
      var file = files.next();
      var content = file.getBlob().getDataAsString("UTF-8");
      return ContentService.createTextOutput(content).setMimeType(ContentService.MimeType.JSON);
    } else {
      return jsonResponse({ status: "empty", message: "Banco de dados ainda não inicializado." });
    }
  } catch (err) {
    return jsonResponse({ status: "error", message: err.toString() });
  }
}

function doPost(e) {
  // BLOQUEIO DE CONCORRÊNCIA MULTI-USUÁRIO (LOCK SERVICE)
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000); // Aguarda até 30s se houver múltiplas requisições simultâneas
  } catch (eLock) {
    return jsonResponse({ status: "error", message: "Servidor ocupado gravando outro lançamento. Tente novamente em alguns segundos." });
  }

  try {
    var postData = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var payload = JSON.parse(postData);
    var action = payload.action || "save";
    var folder = getOrCreateFolder(FOLDER_NAME);

    // Criar Ponto de Restauração / Backup Manual (Checkpoint)
    if (action === "create_checkpoint") {
      var now = new Date();
      var timestamp = formatDate(now);
      var checkpointName = "carcontrol_checkpoint_" + timestamp + ".json";
      var content = JSON.stringify(payload.data || payload, null, 2);
      folder.createFile(checkpointName, content, MimeType.PLAIN_TEXT);

      // Copia também uma foto do Google Sheets para a pasta de backups
      var backupFolder = getOrCreateFolder(BACKUP_FOLDER_NAME, folder);
      var ss = getOrCreateSpreadsheet(folder);
      DriveApp.getFileById(ss.getId()).makeCopy("CARCONTROL_SHEETS_BACKUP_" + timestamp, backupFolder);

      return jsonResponse({ status: "success", fileName: checkpointName, message: "Backup de segurança e snapshot das planilhas salvos com sucesso!" });
    }

    // Upload de Imagens e Documentos para Pastas Organizadas por Categoria
    if (action === "UPLOAD_MEDIA" || action === "upload_media") {
      var mediaBase64 = payload.base64Data || payload.base64 || payload.image;
      if (!mediaBase64) return jsonResponse({ status: "error", message: "Dados da imagem não fornecidos." });

      var category = payload.folderCategory || payload.category || "Geral"; // Comprovantes, Vistorias, Carros, RH, etc
      var customName = payload.fileName || ("media_" + formatDate(new Date()) + ".jpg");
      var mimeTypeStr = payload.mimeType || "image/jpeg";

      if (mediaBase64.indexOf(",") !== -1) {
        mediaBase64 = mediaBase64.substring(mediaBase64.indexOf(",") + 1);
      }

      var decodedBlob = Utilities.newBlob(Utilities.base64Decode(mediaBase64), mimeTypeStr, customName);
      var midiaParentFolder = getOrCreateFolder("Midia", folder);
      var categoryFolder = getOrCreateFolder(category, midiaParentFolder);

      var newFile = categoryFolder.createFile(decodedBlob);
      try {
        newFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (eShare) {}

      var fileId = newFile.getId();
      var fileUrl = "https://lh3.googleusercontent.com/d/" + fileId;
      var webViewLink = newFile.getUrl();

      return jsonResponse({
        status: "success",
        fileId: fileId,
        url: fileUrl,
        webViewLink: webViewLink,
        fileName: customName,
        category: category,
        message: "Arquivo armazenado com sucesso em Midia/" + category + "!"
      });
    }

    // GRAVAÇÃO E SINCRONIZAÇÃO GERAL NO GOOGLE SHEETS + DRIVE
    var incomingData = payload.data || payload;

    // 1. Obter ou mesclar com banco JSON existente
    var existingData = null;
    var files = folder.getFilesByName(ROOT_FILE_NAME);
    if (files.hasNext()) {
      var existingFile = files.next();
      try {
        existingData = JSON.parse(existingFile.getBlob().getDataAsString("UTF-8"));
      } catch (err) {
        existingData = null;
      }
    }

    var mergedData = mergeDatabaseObjects(existingData, incomingData);

    // 2. Atualizar arquivo JSON no Google Drive
    var filesToDelete = folder.getFilesByName(ROOT_FILE_NAME);
    while (filesToDelete.hasNext()) {
      filesToDelete.next().setTrashed(true);
    }
    folder.createFile(ROOT_FILE_NAME, JSON.stringify(mergedData, null, 2), MimeType.PLAIN_TEXT);

    // 3. ESTRUTURAR E ATUALIZAR TABELAS NO GOOGLE SHEETS
    var ss = getOrCreateSpreadsheet(folder);
    syncDataToGoogleSheets(ss, mergedData);

    // 4. Garantir gatilho de backup diário
    setupDailyBackupTrigger();

    return jsonResponse({ 
      status: "success", 
      timestamp: new Date().getTime(), 
      spreadsheetUrl: ss.getUrl(),
      spreadsheetName: ss.getName(),
      data: mergedData,
      message: "Sincronizado e tabelado com sucesso no Google Sheets (" + ss.getName() + ")!" 
    });

  } catch (err) {
    return jsonResponse({ status: "error", message: err.toString() });
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

// =========================================================================
// SINCRONIZAÇÃO E CRIAÇÃO DAS TABELAS NO GOOGLE SHEETS
// =========================================================================
function syncDataToGoogleSheets(ss, data) {
  if (!data || typeof data !== 'object') return;

  var currentYear = new Date().getFullYear();

  // 1. ABA CLIENTES
  if (Array.isArray(data.clientes)) {
    var sheetClientes = getOrCreateSheet(ss, "Clientes", [
      "ID", "Nome", "CPF / CNPJ", "Telefone / WhatsApp", "E-mail", "Endereço", "Cidade", "UF", "Observações", "Data Cadastro"
    ]);
    var rowsClientes = data.clientes.map(function(c) {
      return [
        c.id || "", c.nome || "", c.cpfCnpj || c.cpf || c.cnpj || "", c.telefone || c.celular || "",
        c.email || "", c.endereco || "", c.cidade || "", c.uf || "", c.observacoes || "", c.dataCadastro || ""
      ];
    });
    writeRowsToSheet(sheetClientes, rowsClientes);
  }

  // 2. ABA VEÍCULOS
  if (Array.isArray(data.carros)) {
    var sheetVeiculos = getOrCreateSheet(ss, "Veiculos", [
      "ID", "Placa", "Modelo", "Marca / Fabricante", "Ano Modelo", "Cor", "Chassi", "Km Atual", "ID Cliente", "Nome Cliente", "Data Cadastro"
    ]);
    var rowsVeiculos = data.carros.map(function(v) {
      return [
        v.id || "", v.placa || "", v.modelo || "", v.marca || "", v.ano || v.anoModelo || "",
        v.cor || "", v.chassi || "", v.quilometragem || v.km || 0, v.clienteId || "", v.clienteNome || "", v.dataCadastro || ""
      ];
    });
    writeRowsToSheet(sheetVeiculos, rowsVeiculos);
  }

  // 3. ABA ORDENS DE SERVIÇO (PARTICIONADO POR ANO)
  if (Array.isArray(data.ordensServico)) {
    var sheetOS = getOrCreateSheet(ss, "OrdensServico_" + currentYear, [
      "ID", "Número OS", "Cliente", "Placa", "Veículo", "Status", "Valor Peças", "Valor Serviços", "Desconto", "Valor Total", "Data Entrada", "Previsão", "Data Conclusão", "Mecânico Responsável"
    ]);
    var rowsOS = data.ordensServico.map(function(os) {
      return [
        os.id || "", os.numero || os.numeroOS || "", os.clienteNome || os.cliente || "", os.placa || "",
        os.veiculoModelo || os.veiculo || "", os.status || "", os.valorPecas || os.totalPecas || 0,
        os.valorServicos || os.totalServicos || 0, os.desconto || 0, os.valorTotal || os.total || 0,
        os.dataEntrada || os.dataAbertura || "", os.dataPrevisao || "", os.dataConclusao || os.dataFechamento || "",
        os.mecanicoResponsavel || os.responsavel || ""
      ];
    });
    writeRowsToSheet(sheetOS, rowsOS);
  }

  // 4. ABA FINANCEIRO (LANCAMENTOS & CAIXA PARTICIONADOS POR ANO)
  if (Array.isArray(data.movimentacoesCaixa) || Array.isArray(data.despesas) || Array.isArray(data.vendas)) {
    var sheetFin = getOrCreateSheet(ss, "Financeiro_" + currentYear, [
      "ID", "Tipo (Receita/Despesa)", "Categoria / Plano Contas", "Descrição", "Valor", "Data Vencimento", "Data Pagamento", "Status", "Forma Pagamento", "Conta Bancária"
    ]);
    var allFin = [];

    if (Array.isArray(data.movimentacoesCaixa)) {
      data.movimentacoesCaixa.forEach(function(m) {
        allFin.push([
          m.id || "", m.tipo || "Receita", m.categoria || "Geral", m.descricao || "",
          m.valor || 0, m.dataVencimento || m.data || "", m.dataPagamento || m.data || "",
          m.status || "Pago", m.formaPagamento || m.metodo || "", m.contaBancaria || "Caixa Principal"
        ]);
      });
    }

    if (Array.isArray(data.despesas)) {
      data.despesas.forEach(function(d) {
        allFin.push([
          d.id || "", "Despesa", d.categoria || "Despesas Operacionais", d.descricao || d.titulo || "",
          d.valor || 0, d.dataVencimento || d.data || "", d.dataPagamento || "",
          d.status || (d.pago ? "Pago" : "Pendente"), d.formaPagamento || "", d.conta || ""
        ]);
      });
    }

    writeRowsToSheet(sheetFin, allFin);
  }

  // 5. ABA OCORRÊNCIAS DE RH & FALTAS
  if (Array.isArray(data.rhOcorrencias)) {
    var sheetRH = getOrCreateSheet(ss, "Ocorrencias_RH", [
      "ID", "Colaborador ID", "Nome Colaborador", "Tipo Ocorrência", "Data", "Minutos Atraso", "Horas Perdidas", "Motivo / Justificativa", "Aprovado Gestão"
    ]);
    var rowsRH = data.rhOcorrencias.map(function(r) {
      var horasPerdidas = r.tipo === 'falta_injustificada' || r.tipo === 'falta_justificada' ? 8 : (r.minutosAtraso ? r.minutosAtraso / 60 : 0);
      return [
        r.id || "", r.usuarioId || r.colaboradorId || "", r.usuarioNome || r.colaboradorNome || "",
        r.tipo || "", r.data || "", r.minutosAtraso || 0, horasPerdidas, r.descricao || r.motivo || "", r.aprovado ? "Sim" : "Não"
      ];
    });
    writeRowsToSheet(sheetRH, rowsRH);
  }

  // 6. ABA PEÇAS E ESTOQUE
  if (Array.isArray(data.produtos)) {
    var sheetEstoque = getOrCreateSheet(ss, "Estoque_Produtos", [
      "ID", "SKU / Código", "Descrição / Nome Peça", "Marca / Fabricante", "Preço Custo", "Preço Venda", "Estoque Atual", "Estoque Mínimo", "Localização"
    ]);
    var rowsEstoque = data.produtos.map(function(p) {
      return [
        p.id || "", p.sku || p.codigo || "", p.nome || p.descricao || "", p.marca || "",
        p.precoCusto || p.custo || 0, p.precoVenda || p.preco || 0, p.estoqueAtual || p.quantidade || 0,
        p.estoqueMinimo || 0, p.localizacao || ""
      ];
    });
    writeRowsToSheet(sheetEstoque, rowsEstoque);
  }

  // 7. ABA SERVIÇOS
  if (Array.isArray(data.servicos)) {
    var sheetServicos = getOrCreateSheet(ss, "Servicos", [
      "ID", "Nome Serviço", "Categoria", "Preço Base", "Tempo Estimado (Minutos)"
    ]);
    var rowsServicos = data.servicos.map(function(s) {
      return [
        s.id || "", s.nome || "", s.categoria || "", s.precoBase || s.preco || 0, s.tempoEstimado || 30
      ];
    });
    writeRowsToSheet(sheetServicos, rowsServicos);
  }

  // 8. ABA AGENDAMENTOS E COMPROMISSOS
  if (Array.isArray(data.compromissos)) {
    var sheetAgenda = getOrCreateSheet(ss, "Agendamentos", [
      "ID", "Cliente", "Placa / Veículo", "Data e Hora", "Serviço Solicitado", "Status", "Observações"
    ]);
    var rowsAgenda = data.compromissos.map(function(ag) {
      return [
        ag.id || "", ag.clienteNome || ag.cliente || "", ag.veiculo || ag.placa || "",
        ag.dataHora || ag.data || "", ag.servico || ag.titulo || "", ag.status || "", ag.observacoes || ""
      ];
    });
    writeRowsToSheet(sheetAgenda, rowsAgenda);
  }
}

// HELPERS DE GOOGLE SHEETS
function getOrCreateSpreadsheet(folder) {
  var files = folder.getFilesByName(SPREADSHEET_BASE_NAME);
  if (files.hasNext()) {
    var file = files.next();
    return SpreadsheetApp.openById(file.getId());
  }
  var newSs = SpreadsheetApp.create(SPREADSHEET_BASE_NAME);
  var ssFile = DriveApp.getFileById(newSs.getId());
  folder.addFile(ssFile);
  DriveApp.getRootFolder().removeFile(ssFile);
  return newSs;
}

function getOrCreateSheet(ss, sheetName, headers) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    // Remove abas padrão desnecessárias (como 'Página1' ou 'Sheet1')
    var defaultSheet = ss.getSheetByName("Página1") || ss.getSheetByName("Sheet1");
    if (defaultSheet && ss.getSheets().length > 1) {
      try { ss.deleteSheet(defaultSheet); } catch(e) {}
    }
  }
  
  // Escreve os cabeçalhos se a aba for nova
  if (headers && sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setFontWeight("bold");
    headerRange.setBackground("#1E293B");
    headerRange.setFontColor("#FFFFFF");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function writeRowsToSheet(sheet, rows) {
  if (!rows || rows.length === 0) return;
  
  // Limpa conteúdo antigo mantendo a linha do cabeçalho
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).clearContent();
  }
  
  var numRows = rows.length;
  var numCols = rows[0].length;
  sheet.getRange(2, 1, numRows, numCols).setValues(rows);
}

// FUSÃO MULTI-USUÁRIO DE REGISTROS
function mergeDatabaseObjects(existing, incoming) {
  if (!existing) return incoming;
  if (!incoming) return existing;

  var result = {};
  for (var key in incoming) {
    result[key] = incoming[key];
  }

  if (typeof existing.contadorOS === 'number' && typeof incoming.contadorOS === 'number') {
    result.contadorOS = Math.max(existing.contadorOS, incoming.contadorOS);
  }

  var collections = [
    'clientes', 'carros', 'leads', 'oportunidades', 'ordensServico',
    'fornecedores', 'produtos', 'servicos', 'usuarios', 'contasBancarias',
    'checkIns', 'compromissos', 'vendas', 'compras', 'pedidosCompra',
    'despesas', 'rhOcorrencias', 'movimentacoesCaixa', 'planoContas'
  ];

  collections.forEach(function(colKey) {
    var existList = Array.isArray(existing[colKey]) ? existing[colKey] : [];
    var incList = Array.isArray(incoming[colKey]) ? incoming[colKey] : [];
    
    var itemMap = {};
    existList.forEach(function(item) { if (item && item.id) itemMap[item.id] = item; });
    incList.forEach(function(item) {
      if (item && item.id) {
        itemMap[item.id] = Object.assign({}, itemMap[item.id] || {}, item);
      }
    });

    var mergedList = [];
    for (var idKey in itemMap) { mergedList.push(itemMap[idKey]); }
    result[colKey] = mergedList;
  });

  result.ultimoBackup = new Date().toISOString();
  return result;
}

// BACKUP DIÁRIO AUTOMÁTICO (TRIGGER À MEIA-NOITE)
function setupDailyBackupTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  var exists = false;
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === "runDailyBackup") {
      exists = true;
      break;
    }
  }
  if (!exists) {
    ScriptApp.newTrigger("runDailyBackup")
      .timeBased()
      .everyDays(1)
      .atHour(0)
      .create();
  }
}

function runDailyBackup() {
  try {
    var folder = getOrCreateFolder(FOLDER_NAME);
    var backupFolder = getOrCreateFolder(BACKUP_FOLDER_NAME, folder);
    var ss = getOrCreateSpreadsheet(folder);
    var timestamp = formatDate(new Date());

    DriveApp.getFileById(ss.getId()).makeCopy("BACKUP_SHEETS_CARCONTROL_" + timestamp, backupFolder);

    var files = folder.getFilesByName(ROOT_FILE_NAME);
    if (files.hasNext()) {
      var rootFile = files.next();
      rootFile.makeCopy("BACKUP_JSON_CARCONTROL_" + timestamp + ".json", backupFolder);
    }
  } catch (e) {}
}

function getOrCreateFolder(folderName, parentFolder) {
  var targetFolder = parentFolder ? parentFolder : DriveApp;
  var folders = targetFolder.getFoldersByName(folderName);
  if (folders.hasNext()) return folders.next();
  return parentFolder ? parentFolder.createFolder(folderName) : DriveApp.createFolder(folderName);
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function formatDate(date) {
  var pad = function(n) { return n < 10 ? '0' + n : n; };
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) + "_" + pad(date.getHours()) + "-" + pad(date.getMinutes());
}
`;

