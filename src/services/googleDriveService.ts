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
    'permissoesPorCargo'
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

    saveDriveConfig({
      webappUrl: cleanUrl,
      lastSyncTimestamp: now,
      syncStatus: 'synced',
      currentFileName: 'carcontrol_db.json',
      isReadOnly: false
    });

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
 */
export const GOOGLE_APPS_SCRIPT_CODE = `// =========================================================================
// CARCONTROL - BANCO DE DADOS MULTI-USUÁRIO NO GOOGLE DRIVE
// Link direto para criar/editar o script: https://script.new ou https://script.google.com
// Instruções de Implantação:
// 1. Clique em "Implantar" (Deploy) > "Nova implantação" (New deployment)
// 2. Clique no ícone de engrenagem e escolha "App da Web" (Web app)
// 3. Configure:
//    - Descrição: CarControl Database API
//    - Executar como: "Eu (seu email)"
//    - Quem pode acessar: "Qualquer pessoa" (Anyone)
// 4. Clique em "Implantar", autorize o acesso e copie o link gerado (/exec)
// =========================================================================

const FOLDER_NAME = "CarControl_Data";
const ROOT_FILE_NAME = "carcontrol_db.json";

function doGet(e) {
  try {
    var params = e ? e.parameter : {};
    var action = params.action || "get";
    var folder = getOrCreateFolder(FOLDER_NAME);

    // Teste de conexão / Ping
    if (action === "ping" || action === "test") {
      var rootFiles = folder.getFilesByName(ROOT_FILE_NAME);
      var exists = rootFiles.hasNext();
      return jsonResponse({
        status: "success",
        hasDatabase: exists,
        folder: FOLDER_NAME,
        message: exists 
          ? "Conexão ativa! Banco de dados encontrado no Google Drive." 
          : "Conexão ativa! Pasta criada, aguardando primeiro envio de dados."
      });
    }

    // Listar todos os arquivos (Checkpoints e Banco Raiz)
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
          lastUpdated: file.getLastUpdated().getTime()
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

    // Padrão: Buscar arquivo Banco Raiz
    var files = folder.getFilesByName(ROOT_FILE_NAME);
    if (files.hasNext()) {
      var file = files.next();
      var content = file.getBlob().getDataAsString("UTF-8");
      return ContentService.createTextOutput(content).setMimeType(ContentService.MimeType.JSON);
    } else {
      return jsonResponse({ status: "empty", message: "Banco de dados ainda não criado no Google Drive." });
    }
  } catch (err) {
    return jsonResponse({ status: "error", message: err.toString() });
  }
}

function doPost(e) {
  // Lock para evitar concorrência simultânea entre múltiplos usuários
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000); // Aguarda até 20 segundos para lock seguro
  } catch (eLock) {
    return jsonResponse({ status: "error", message: "Servidor ocupado processando outra gravação. Tente novamente em alguns segundos." });
  }

  try {
    var postData = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var payload = JSON.parse(postData);
    var action = payload.action || "save";
    var folder = getOrCreateFolder(FOLDER_NAME);

    // Criar um Ponto de Restauração (Checkpoint) duplicado
    if (action === "create_checkpoint") {
      var now = new Date();
      var timestamp = formatDate(now);
      var checkpointName = "carcontrol_checkpoint_" + timestamp + ".json";
      var content = JSON.stringify(payload.data || payload, null, 2);
      folder.createFile(checkpointName, content, MimeType.PLAIN_TEXT);
      return jsonResponse({ status: "success", fileName: checkpointName, message: "Ponto de restauração criado com sucesso!" });
    }

    // Promover um Checkpoint para Banco Raiz Principal
    if (action === "set_as_root") {
      var selectedFileName = payload.fileName;
      if (!selectedFileName) return jsonResponse({ status: "error", message: "Nome do arquivo não fornecido." });

      var selectedFiles = folder.getFilesByName(selectedFileName);
      if (!selectedFiles.hasNext()) return jsonResponse({ status: "error", message: "Arquivo selecionado não existe." });

      var selectedFile = selectedFiles.next();
      var selectedContent = selectedFile.getBlob().getDataAsString("UTF-8");

      // Renomeia o banco raiz antigo para arquivar como backup
      var rootFiles = folder.getFilesByName(ROOT_FILE_NAME);
      if (rootFiles.hasNext()) {
        var oldRoot = rootFiles.next();
        var archiveName = "carcontrol_backup_raiz_" + formatDate(new Date()) + ".json";
        oldRoot.setName(archiveName);
      }

      // Cria o novo banco Raiz com o conteúdo do checkpoint escolhido
      folder.createFile(ROOT_FILE_NAME, selectedContent, MimeType.PLAIN_TEXT);

      return jsonResponse({ 
        status: "success", 
        message: "Banco de dados alterado para " + selectedFileName + " com sucesso!",
        content: JSON.parse(selectedContent)
      });
    }

    // Upload de Imagens/Mídia para pastas organizadas por Categoria (Midia/Comprovantes, Midia/Vistorias, Midia/Carros, Midia/Usuarios, etc)
    if (action === "UPLOAD_MEDIA" || action === "upload_media") {
      var mediaBase64 = payload.base64Data || payload.base64 || payload.image;
      if (!mediaBase64) return jsonResponse({ status: "error", message: "Dados da imagem não fornecidos." });

      var category = payload.folderCategory || payload.category || "Geral"; // Comprovantes, Vistorias, Carros, Usuarios, Oficina
      var customName = payload.fileName || ("media_" + formatDate(new Date()) + ".jpg");
      var mimeTypeStr = payload.mimeType || "image/jpeg";

      // Remove prefixo data:image/...;base64, se existir
      if (mediaBase64.indexOf(",") !== -1) {
        mediaBase64 = mediaBase64.substring(mediaBase64.indexOf(",") + 1);
      }

      var decodedBlob = Utilities.newBlob(Utilities.base64Decode(mediaBase64), mimeTypeStr, customName);

      // Pasta Raiz Midia -> Subpasta da Categoria
      var midiaParentFolder = getOrCreateFolder("Midia", folder);
      var categoryFolder = getOrCreateFolder(category, midiaParentFolder);

      var newFile = categoryFolder.createFile(decodedBlob);
      try {
        newFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (eShare) {}

      var fileId = newFile.getId();
      // Link leve otimizado para embed/visualização rápida no navegador
      var fileUrl = "https://lh3.googleusercontent.com/d/" + fileId;
      var webViewLink = newFile.getUrl();

      return jsonResponse({
        status: "success",
        fileId: fileId,
        url: fileUrl,
        webViewLink: webViewLink,
        fileName: customName,
        category: category,
        message: "Imagem salva com sucesso em Midia/" + category + "!"
      });
    }

    // Padrão: Salvar/Mesclar Multi-Usuário (Delta Sync)
    var incomingData = payload.data || payload;
    
    // Obter banco existente para fusão inteligente (evita sobrescrever dados de outros usuários)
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

    // Limpar arquivo antigo e gravar o consolidado
    var filesToDelete = folder.getFilesByName(ROOT_FILE_NAME);
    while (filesToDelete.hasNext()) {
      var oldFile = filesToDelete.next();
      oldFile.setTrashed(true);
    }
    
    folder.createFile(ROOT_FILE_NAME, JSON.stringify(mergedData, null, 2), MimeType.PLAIN_TEXT);

    return jsonResponse({ 
      status: "success", 
      timestamp: new Date().getTime(), 
      data: mergedData,
      message: "Sincronizado e consolidado no Google Drive!" 
    });
  } catch (err) {
    return jsonResponse({ status: "error", message: err.toString() });
  } finally {
    try { lock.releaseLock(); } catch(e) {}
  }
}

// FUSÃO INTELIGENTE MULTI-USUÁRIO (TIPO POWER BI DELTA)
function mergeDatabaseObjects(existing, incoming) {
  if (!existing) return incoming;
  if (!incoming) return existing;

  var result = {};
  
  // Copiar campos normais
  for (var key in incoming) {
    result[key] = incoming[key];
  }

  // Atualizar contadores para o maior valor
  if (typeof existing.contadorOS === 'number' && typeof incoming.contadorOS === 'number') {
    result.contadorOS = Math.max(existing.contadorOS, incoming.contadorOS);
  }
  if (typeof existing.contadorPedidoCompra === 'number' && typeof incoming.contadorPedidoCompra === 'number') {
    result.contadorPedidoCompra = Math.max(existing.contadorPedidoCompra, incoming.contadorPedidoCompra);
  }

  // Lista completa de arrays de entidades que devem ser mescladas por ID
  var collections = [
    'clientes', 'carros', 'leads', 'oportunidades', 'ordensServico',
    'fornecedores', 'produtos', 'servicos', 'usuarios', 'contasBancarias',
    'checkIns', 'compromissos', 'vendas', 'compras', 'pedidosCompra',
    'pedidosVenda', 'despesas', 'interacoesCRM', 'cotacoes', 'propostas',
    'movimentacoesCaixa', 'historicoPrecosPecas', 'workflowStages', 'crmStages',
    'automationRules', 'checklistTemplates', 'templatesChecklist', 'permissoesPorCargo'
  ];

  collections.forEach(function(colKey) {
    var existList = Array.isArray(existing[colKey]) ? existing[colKey] : [];
    var incList = Array.isArray(incoming[colKey]) ? incoming[colKey] : [];
    
    var itemMap = {};
    
    // Adiciona existentes
    existList.forEach(function(item) {
      if (item && item.id) {
        itemMap[item.id] = item;
      }
    });

    // Mescla entradas recebidas do cliente
    incList.forEach(function(item) {
      if (item && item.id) {
        if (!itemMap[item.id]) {
          itemMap[item.id] = item;
        } else {
          // Atualiza registro existente preservando alterações mais recentes
          var existingItem = itemMap[item.id];
          var extDate = existingItem.dataModificacao || existingItem.dataAtualizacao || existingItem.data || existingItem.dataHora || 0;
          var incDate = item.dataModificacao || item.dataAtualizacao || item.data || item.dataHora || 0;
          
          if (incDate >= extDate) {
            itemMap[item.id] = Object.assign({}, existingItem, item);
          } else {
            itemMap[item.id] = Object.assign({}, item, existingItem);
          }
        }
      }
    });

    var mergedList = [];
    for (var idKey in itemMap) {
      mergedList.push(itemMap[idKey]);
    }
    result[colKey] = mergedList;
  });

  // Mesclagem especial de Plano de Contas por código contábil
  if (Array.isArray(incoming.planoContas) || Array.isArray(existing.planoContas)) {
    var pExist = Array.isArray(existing.planoContas) ? existing.planoContas : [];
    var pInc = Array.isArray(incoming.planoContas) ? incoming.planoContas : [];
    var pMap = {};
    pExist.forEach(function(p) { if (p && p.codigo) pMap[p.codigo] = p; });
    pInc.forEach(function(p) { if (p && p.codigo) pMap[p.codigo] = Object.assign({}, pMap[p.codigo] || {}, p); });
    var pList = [];
    for (var codeKey in pMap) { pList.push(pMap[codeKey]); }
    result.planoContas = pList;
  }

  // Mesclagem de origens de lead sem duplicar
  if (Array.isArray(incoming.origensLead) || Array.isArray(existing.origensLead)) {
    var oExist = Array.isArray(existing.origensLead) ? existing.origensLead : [];
    var oInc = Array.isArray(incoming.origensLead) ? incoming.origensLead : [];
    var oSet = {};
    oExist.forEach(function(o) { if (typeof o === 'string') oSet[o] = true; });
    oInc.forEach(function(o) { if (typeof o === 'string') oSet[o] = true; });
    result.origensLead = Object.keys(oSet);
  }

  // Mesclagem de configurações gerais
  if (existing.oficinaConfig || incoming.oficinaConfig) {
    result.oficinaConfig = Object.assign({}, existing.oficinaConfig || {}, incoming.oficinaConfig || {});
  }
  if (existing.configuracoesInterface || incoming.configuracoesInterface) {
    result.configuracoesInterface = Object.assign({}, existing.configuracoesInterface || {}, incoming.configuracoesInterface || {});
  }

  result.ultimoBackup = new Date().toISOString();

  return result;
}

function getOrCreateFolder(folderName) {
  var folders = DriveApp.getFoldersByName(folderName);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(folderName);
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function formatDate(date) {
  var pad = function(n) { return n < 10 ? '0' + n : n; };
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) + "_" + pad(date.getHours()) + "-" + pad(date.getMinutes());
}
`;
