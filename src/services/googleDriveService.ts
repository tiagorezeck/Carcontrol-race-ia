import type { MecanicaflowData } from '@/types/mecanicaflow';
import { initialData } from '@/data/sampleData';

export interface DriveConfig {
  webappUrl: string;
  apiSecret?: string;
  autoSync: boolean;
  folderName: string;
  lastSyncTimestamp?: number;
  syncStatus?: 'synced' | 'syncing' | 'error' | 'offline';
  currentFileName?: string;
  isReadOnly?: boolean;
  multiUserMerge?: boolean;
  spreadsheetUrl?: string;
  spreadsheetName?: string;
  securedWithToken?: boolean;
  engineVersion?: string;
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
  apiSecret: '',
  autoSync: true,
  folderName: 'CARCONTROL_SYS',
  lastSyncTimestamp: undefined,
  syncStatus: 'offline',
  currentFileName: 'CARCONTROL_SYS.json',
  isReadOnly: false,
  multiUserMerge: true,
  engineVersion: '2.0-Enterprise'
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

// Enviando estado/banco para o Drive (Push com Smart Merge no Servidor e Suporte a Token)
export const pushToGoogleDrive = async <T>(
  url: string,
  state: T
): Promise<{ success: boolean; message: string; timestamp: number; mergedData?: T }> => {
  const validation = validateWebAppUrl(url);
  if (!validation.isValid) {
    throw new Error(validation.error);
  }
  const cleanUrl = validation.cleanedUrl;
  const config = getDriveConfig();

  const now = Date.now();
  const payloadState = {
    ...(state as object),
    updatedAt: now
  };

  try {
    const response = await fetch(cleanUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ 
        action: 'save', 
        apiToken: config.apiSecret || undefined,
        data: payloadState 
      }),
      redirect: 'follow'
    });

    const result = await handleScriptResponse(response);
    if (result.status === 'error' || result.status === 'unauthorized') {
      throw new Error((result.message as string) || 'Erro retornado pelo script do Google Drive.');
    }

    if (result.spreadsheetUrl) {
      saveDriveConfig({
        webappUrl: cleanUrl,
        lastSyncTimestamp: now,
        syncStatus: 'synced',
        currentFileName: 'CARCONTROL_SYS.json',
        isReadOnly: false,
        spreadsheetUrl: result.spreadsheetUrl as string,
        spreadsheetName: (result.spreadsheetName as string) || 'CARCONTROL_SYS_PLANILHAS'
      });
    } else {
      saveDriveConfig({
        webappUrl: cleanUrl,
        lastSyncTimestamp: now,
        syncStatus: 'synced',
        currentFileName: 'CARCONTROL_SYS.json',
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

// Puxando estado do Drive (Pull com Suporte a Cache e Token)
export const fetchFromGoogleDrive = async <T>(
  url: string,
  fileName?: string
): Promise<T | null> => {
  const validation = validateWebAppUrl(url);
  if (!validation.isValid) {
    throw new Error(validation.error);
  }
  const cleanUrl = validation.cleanedUrl;
  const config = getDriveConfig();
  const tokenParam = config.apiSecret ? `&apiToken=${encodeURIComponent(config.apiSecret)}` : '';

  const fetchUrl = fileName
    ? `${cleanUrl}?action=get_file&fileName=${encodeURIComponent(fileName)}${tokenParam}`
    : `${cleanUrl}?action=get${tokenParam}`;

  try {
    const response = await fetch(fetchUrl, {
      method: 'GET',
      redirect: 'follow'
    });

    const data = await handleScriptResponse(response);

    if (data.status === 'empty') {
      return null;
    }

    if (data.status === 'error' || data.status === 'unauthorized') {
      throw new Error((data.message as string) || 'Erro no Google Apps Script.');
    }

    saveDriveConfig({ lastSyncTimestamp: Date.now(), syncStatus: 'synced' });
    return data as T;
  } catch (err: unknown) {
    saveDriveConfig({ syncStatus: 'offline' });
    throw err;
  }
};

// Testa a conectividade com o Apps Script e diagnostica segurança por Token
export const testGoogleDriveConnection = async (
  url: string,
  tokenOverride?: string
): Promise<{ success: boolean; hasDatabase: boolean; message: string; folderName?: string; securedWithToken?: boolean; spreadsheetUrl?: string }> => {
  const validation = validateWebAppUrl(url);
  if (!validation.isValid) {
    return { success: false, hasDatabase: false, message: validation.error || 'URL inválida.' };
  }
  const cleanUrl = validation.cleanedUrl;
  const config = getDriveConfig();
  const activeToken = tokenOverride !== undefined ? tokenOverride : (config.apiSecret || '');
  const tokenParam = activeToken ? `&apiToken=${encodeURIComponent(activeToken)}` : '';

  try {
    const response = await fetch(`${cleanUrl}?action=ping${tokenParam}`, {
      method: 'GET',
      redirect: 'follow'
    });

    const data = await handleScriptResponse(response);

    if (data.status === 'unauthorized') {
      return {
        success: false,
        hasDatabase: false,
        securedWithToken: true,
        message: 'Acesso bloqueado: Este Apps Script está protegido com API Secret. Informe o token correto nas configurações.'
      };
    }

    if (data.status === 'success') {
      if (data.spreadsheetUrl) {
        saveDriveConfig({
          spreadsheetUrl: data.spreadsheetUrl as string,
          spreadsheetName: (data.spreadsheetName as string) || 'CARCONTROL_SYS_PLANILHAS',
          securedWithToken: Boolean(data.securedWithToken)
        });
      }
      return {
        success: true,
        hasDatabase: Boolean(data.hasDatabase),
        securedWithToken: Boolean(data.securedWithToken),
        spreadsheetUrl: data.spreadsheetUrl as string | undefined,
        message: (data.message as string) || 'Conexão estabelecida com sucesso!',
        folderName: (data.folder as string) || 'CARCONTROL_SYS'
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

// Configurar ou alterar o API_SECRET diretamente no Apps Script
export const updateScriptApiSecret = async (
  url: string,
  newSecret: string
): Promise<{ success: boolean; message: string }> => {
  const validation = validateWebAppUrl(url);
  if (!validation.isValid) throw new Error(validation.error);
  const cleanUrl = validation.cleanedUrl;
  const config = getDriveConfig();

  const response = await fetch(cleanUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'SET_API_SECRET',
      apiToken: config.apiSecret || undefined,
      newSecret: newSecret.trim()
    }),
    redirect: 'follow'
  });

  const result = await handleScriptResponse(response);
  if (result.status === 'error' || result.status === 'unauthorized') {
    throw new Error((result.message as string) || 'Falha ao atualizar API Secret.');
  }

  saveDriveConfig({ 
    apiSecret: newSecret.trim(), 
    securedWithToken: Boolean(newSecret.trim()) 
  });
  return { 
    success: true, 
    message: (result.message as string) || 'API Secret atualizado com sucesso!' 
  };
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
      message: 'Conectado ao Google Drive com sucesso! O banco de dados foi inicializado na pasta CARCONTROL_SYS da sua conta.',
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
  const config = getDriveConfig();

  const response = await fetch(cleanUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ 
      action: 'create_checkpoint', 
      apiToken: config.apiSecret || undefined,
      data: state 
    }),
    redirect: 'follow'
  });

  const result = await response.json();
  if (result.status === 'error' || result.status === 'unauthorized') {
    throw new Error(result.message || 'Erro ao criar checkpoint.');
  }
  return result.fileName;
};

// Listar todos os checkpoints e bancos salvos
export const listDriveFiles = async (url: string): Promise<DriveFileInfo[]> => {
  const cleanUrl = cleanWebAppUrl(url);
  if (!cleanUrl) throw new Error('URL do Drive não configurada.');
  const config = getDriveConfig();
  const tokenParam = config.apiSecret ? `&apiToken=${encodeURIComponent(config.apiSecret)}` : '';

  const response = await fetch(`${cleanUrl}?action=list_files${tokenParam}`, {
    method: 'GET',
    redirect: 'follow'
  });

  const data = await response.json();
  if (data.status === 'error' || data.status === 'unauthorized') {
    throw new Error(data.message || 'Erro ao listar arquivos.');
  }
  return data.files || [];
};

// Define um checkpoint escolhido como Banco Raiz Oficial
export const setDriveFileAsRoot = async <T>(
  url: string,
  fileName: string
): Promise<T> => {
  const cleanUrl = cleanWebAppUrl(url);
  if (!cleanUrl) throw new Error('URL do Drive não configurada.');
  const config = getDriveConfig();

  const response = await fetch(cleanUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ 
      action: 'set_as_root', 
      apiToken: config.apiSecret || undefined,
      fileName 
    }),
    redirect: 'follow'
  });

  const result = await response.json();
  if (result.status === 'error' || result.status === 'unauthorized') {
    throw new Error(result.message || 'Erro ao restaurar checkpoint.');
  }

  saveDriveConfig({ currentFileName: 'CARCONTROL_SYS.json', isReadOnly: false });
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
      apiToken: config.apiSecret || undefined,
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
 * Código em texto do Google Apps Script v2.0 Enterprise
 * Ecossistema Híbrido: Google Drive (JSON NoSQL Master) + Google Sheets (Espelhamento Tabular Multi-Abas) + CacheService + LockService + Token Security
 */
export const GOOGLE_APPS_SCRIPT_CODE = `// =========================================================================
// CARCONTROL v2.0 ENTERPRISE: MOTOR UNIVERSAL (DRIVE + SHEETS + CACHE + LOCK)
// Link para criar ou editar o script: https://script.new ou https://script.google.com
//
// INSTRUÇÕES DE IMPLANTAÇÃO PASSO A PASSO:
// 1. Acesse https://script.new e crie um "Novo Projeto".
// 2. Apague todo o código padrão e COLE este código completo.
// 3. Clique no botão azul "Implantar" (Deploy) > "Nova implantação" (New deployment).
// 4. No ícone de engrenagem, escolha "App da Web" (Web app).
// 5. Configure exatamente:
//    - Descrição: CarControl Universal Data Engine v2.0
//    - Executar como: "Eu (seu email)"
//    - Quem pode acessar: "Qualquer pessoa" (Anyone)
// 6. Clique em "Implantar", autorize o acesso à sua conta Google e COPIE A URL GERADA (/exec).
// 7. Cole a URL no CarControl em: Configurações > Banco de Dados & Checkpoints no Drive.
// =========================================================================

var ROOT_FOLDER_NAME = "CARCONTROL_SYS";
var DATA_FOLDER_NAME = "AppDatabase_Data";
var BACKUP_FOLDER_NAME = "Backups";
var MEDIA_FOLDER_NAME = "Midia";
var SPREADSHEET_BASE_NAME = "CARCONTROL_SYS_PLANILHAS";
var ROOT_FILE_NAME = "CARCONTROL_SYS.json";

var CACHE_KEY_ROOT = "CARCONTROL_SYS_CACHE";
var CACHE_TTL_SECONDS = 1800; // 30 minutos em memória

// =========================================================================
// DO GET (CONSULTAS RÁPIDAS COM CACHE, PING, STATS, LISTAGEM DE CHECKPOINTS)
// =========================================================================
function doGet(e) {
  try {
    var params = e ? e.parameter : {};
    var action = params.action || "get";

    // 0. Validação de Token de Segurança (Opcional - Ativado via API_SECRET)
    var auth = validateSecurityToken(e, null);
    if (!auth.valid) {
      return jsonResponse({ status: "unauthorized", statusCode: 401, message: auth.error }, 401);
    }

    var folders = getCarcontrolFolders();
    var folder = folders.data;

    // 1. PING / TESTE DE CONEXÃO & ESTATÍSTICAS
    if (action === "ping" || action === "test" || action === "stats") {
      var ss = getOrCreateSpreadsheet(folder);
      setupDailyBackupTrigger();

      var exportXlsxUrl = "https://docs.google.com/spreadsheets/d/" + ss.getId() + "/export?format=xlsx";
      var scriptSecret = PropertiesService.getScriptProperties().getProperty("API_SECRET") || "";

      var rootFiles = folder.getFilesByName(ROOT_FILE_NAME);
      if (!rootFiles.hasNext()) {
        rootFiles = folder.getFilesByName("database_root.json");
      }
      var hasRoot = rootFiles.hasNext();
      var rootSize = 0;
      var lastMod = 0;
      if (hasRoot) {
        var rFile = rootFiles.next();
        rootSize = rFile.getSize();
        lastMod = rFile.getLastUpdated().getTime();
      }

      return jsonResponse({
        status: "success",
        statusCode: 200,
        hasDatabase: hasRoot,
        securedWithToken: Boolean(scriptSecret),
        rootFolder: ROOT_FOLDER_NAME,
        folder: ROOT_FOLDER_NAME + "/" + DATA_FOLDER_NAME,
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        spreadsheetId: ss.getId(),
        exportXlsxUrl: exportXlsxUrl,
        cacheEnabled: true,
        lockEnabled: true,
        rootSizeBytes: rootSize,
        lastUpdated: lastMod,
        version: "2.0-Enterprise",
        timestamp: new Date().getTime(),
        message: "Conexão ativa! Motor v2.0 Enterprise pronto (" + ss.getName() + ")."
      });
    }

    // 2. LISTAR ARQUIVOS E CHECKPOINTS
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

    // 3. BUSCAR ARQUIVO ESPECÍFICO POR NOME
    if (action === "get_file") {
      var targetFileName = params.fileName || ROOT_FILE_NAME;
      var targetFiles = folder.getFilesByName(targetFileName);
      if (targetFiles.hasNext()) {
        var tFile = targetFiles.next();
        return ContentService.createTextOutput(tFile.getBlob().getDataAsString("UTF-8"))
          .setMimeType(ContentService.MimeType.JSON);
      }
      return jsonResponse({ status: "error", statusCode: 404, message: "Arquivo não encontrado." }, 404);
    }

    // 4. GET PADRÃO COM CACHE EM MEMÓRIA (<100ms)
    if (!params.nocache) {
      var cachedRoot = getFromCache(CACHE_KEY_ROOT);
      if (cachedRoot) {
        return ContentService.createTextOutput(cachedRoot).setMimeType(ContentService.MimeType.JSON);
      }
    }

    var dbData = {};
    var rootFilesQuery = folder.getFilesByName(ROOT_FILE_NAME);
    if (!rootFilesQuery.hasNext()) {
      rootFilesQuery = folder.getFilesByName("database_root.json");
    }
    if (!rootFilesQuery.hasNext()) {
      rootFilesQuery = folder.getFilesByName("carcontrol_db.json");
    }

    if (rootFilesQuery.hasNext()) {
      try {
        dbData = JSON.parse(rootFilesQuery.next().getBlob().getDataAsString("UTF-8")) || {};
      } catch (eDb) {
        dbData = {};
      }
    } else {
      return jsonResponse({ status: "empty", message: "Banco de dados ainda não inicializado." });
    }

    var serializedData = JSON.stringify(dbData);
    putToCache(CACHE_KEY_ROOT, serializedData, CACHE_TTL_SECONDS);

    return ContentService.createTextOutput(serializedData).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return jsonResponse({ status: "error", statusCode: 500, message: err.toString() }, 500);
  }
}

// =========================================================================
// DO POST (LOCK SERVICE ANTI-CONCORRÊNCIA + BATCH PROCESSING + MIDIA)
// =========================================================================
function doPost(e) {
  var postData = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
  var payload = {};
  try { payload = JSON.parse(postData); } catch (eParse) { payload = {}; }

  // Validação de Token de Segurança
  var auth = validateSecurityToken(e, payload);
  if (!auth.valid) {
    return jsonResponse({ status: "unauthorized", statusCode: 401, message: auth.error }, 401);
  }

  // LockService: Previne condições de corrida entre múltiplos usuários simultâneos
  var lock = LockService.getScriptLock();
  var hasLock = false;
  try {
    hasLock = lock.tryLock(30000);
  } catch (eLock) {
    hasLock = false;
  }

  if (!hasLock) {
    return jsonResponse({
      status: "error",
      statusCode: 429,
      message: "Servidor ocupado processando outra gravação. Tente novamente em instantes."
    }, 429);
  }

  try {
    var action = payload.action || "save";
    var folders = getCarcontrolFolders();
    var folder = folders.data;
    var spreadsheet = getOrCreateSpreadsheet(folder);

    // CONFIGURAR OU ATUALIZAR API SECRET
    if (action === "SET_API_SECRET") {
      var newSecret = String((payload.data && payload.data.newSecret) || payload.newSecret || payload.secret || "").trim();
      if (newSecret) {
        PropertiesService.getScriptProperties().setProperty("API_SECRET", newSecret);
        return jsonResponse({ status: "success", message: "API Secret configurada com sucesso!" });
      } else {
        PropertiesService.getScriptProperties().deleteProperty("API_SECRET");
        return jsonResponse({ status: "success", message: "API Secret removida com sucesso." });
      }
    }

    // CHECKPOINT MANUAL COM SNAPSHOT NO SHEETS E DRIVE
    if (action === "create_checkpoint") {
      var now = new Date();
      var timestamp = formatDate(now);
      var checkpointName = "Checkpoint-" + timestamp + ".json";
      var content = JSON.stringify(payload.data || payload, null, 2);
      folder.createFile(checkpointName, content, MimeType.PLAIN_TEXT);

      // Snapshot da Planilha na pasta Backups
      try {
        DriveApp.getFileById(spreadsheet.getId()).makeCopy("BACKUP_SHEETS_" + timestamp, folders.backup);
      } catch (eCp) {}

      return jsonResponse({ 
        status: "success", 
        fileName: checkpointName,
        message: "Checkpoint salvo com sucesso no Drive e Sheets!" 
      });
    }

    // UPLOAD DE MIDIA / COMPROVANTES / VISTORIAS
    if (action === "UPLOAD_MEDIA" || action === "upload_media") {
      var mediaBase64 = payload.base64Data || payload.base64 || payload.image;
      if (!mediaBase64) return jsonResponse({ status: "error", message: "Dados da imagem não fornecidos." }, 400);

      var category = payload.folderCategory || payload.category || "Geral";
      var customName = payload.fileName || ("media_" + formatDate(new Date()) + ".jpg");
      var mimeTypeStr = payload.mimeType || "image/jpeg";

      if (mediaBase64.indexOf(",") !== -1) {
        mediaBase64 = mediaBase64.substring(mediaBase64.indexOf(",") + 1);
      }

      var decodedBlob = Utilities.newBlob(Utilities.base64Decode(mediaBase64), mimeTypeStr, customName);
      var categoryFolder = getOrCreateFolder(category, folders.media);

      var newFile = categoryFolder.createFile(decodedBlob);
      try {
        newFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (eShare) {}

      var fileId = newFile.getId();
      var fileUrl = "https://lh3.googleusercontent.com/d/" + fileId;

      return jsonResponse({
        status: "success",
        fileId: fileId,
        url: fileUrl,
        webViewLink: newFile.getUrl(),
        fileName: customName,
        category: category,
        message: "Mídia armazenada com sucesso em Midia/" + category + "!"
      });
    }

    // RESTAURAR CHECKPOINT COMO BANCO RAIZ
    if (action === "set_as_root") {
      var srcFileName = payload.fileName;
      var srcFiles = folder.getFilesByName(srcFileName);
      if (!srcFiles.hasNext()) return jsonResponse({ status: "error", message: "Checkpoint não encontrado." }, 404);
      var srcContent = srcFiles.next().getBlob().getDataAsString("UTF-8");

      var oldRoots = folder.getFilesByName(ROOT_FILE_NAME);
      while (oldRoots.hasNext()) { oldRoots.next().setTrashed(true); }
      folder.createFile(ROOT_FILE_NAME, srcContent, MimeType.PLAIN_TEXT);

      var parsedContent = JSON.parse(srcContent);
      syncDataToGoogleSheets(spreadsheet, parsedContent);
      invalidateDatabaseCache();

      return jsonResponse({ status: "success", content: parsedContent });
    }

    // SALVAR E SINCRONIZAR BANCO GERAL (DRIVE JSON + SHEETS ESPELHADO)
    var incomingData = payload.data || payload;
    var existingData = null;
    var currentRoots = folder.getFilesByName(ROOT_FILE_NAME);
    if (!currentRoots.hasNext()) {
      currentRoots = folder.getFilesByName("database_root.json");
    }
    if (!currentRoots.hasNext()) {
      currentRoots = folder.getFilesByName("carcontrol_db.json");
    }
    if (currentRoots.hasNext()) {
      try { existingData = JSON.parse(currentRoots.next().getBlob().getDataAsString("UTF-8")); } catch (eJ) {}
    }

    var mergedData = mergeDatabaseObjects(existingData, incomingData);

    // Substitui arquivos raiz antigos por CARCONTROL_SYS.json
    var namesToClear = [ROOT_FILE_NAME, "database_root.json", "carcontrol_db.json"];
    for (var n = 0; n < namesToClear.length; n++) {
      var toDelete = folder.getFilesByName(namesToClear[n]);
      while (toDelete.hasNext()) { toDelete.next().setTrashed(true); }
    }
    folder.createFile(ROOT_FILE_NAME, JSON.stringify(mergedData, null, 2), MimeType.PLAIN_TEXT);

    // Gravação 100% em bloco (Batch Processing Multi-Abas)
    syncDataToGoogleSheets(spreadsheet, mergedData);

    putToCache(CACHE_KEY_ROOT, JSON.stringify(mergedData), CACHE_TTL_SECONDS);
    setupDailyBackupTrigger();

    return jsonResponse({
      status: "success",
      timestamp: new Date().getTime(),
      spreadsheetUrl: spreadsheet.getUrl(),
      spreadsheetName: spreadsheet.getName(),
      data: mergedData,
      message: "Dados sincronizados com sucesso no Google Drive e Google Sheets (" + spreadsheet.getName() + ")!"
    });

  } catch (err) {
    return jsonResponse({ status: "error", statusCode: 500, message: err.toString() }, 500);
  } finally {
    if (hasLock) {
      try { lock.releaseLock(); } catch(e) {}
    }
  }
}

// =========================================================================
// SINCRONIZAÇÃO EM BLOCO MULTI-ABAS (BATCH PROCESSING - TODAS AS TABELAS)
// =========================================================================
function syncDataToGoogleSheets(ss, data) {
  if (!data || typeof data !== 'object') return;
  var currentYear = new Date().getFullYear();

  // 1. ABA ORDENS DE SERVIÇO
  if (Array.isArray(data.ordensServico)) {
    var sheetOS = getOrCreateSheet(ss, "OS_Ordens_Servico", [
      "ID", "Número OS", "Cliente", "Placa", "Veículo", "Status", 
      "Valor Peças (R$)", "Valor Serviços (R$)", "Desconto (R$)", "Valor Total (R$)", 
      "Data Entrada", "Data Previsão", "Data Conclusão", "Mecânico Responsável"
    ]);
    var rowsOS = data.ordensServico.map(function(os) {
      return [
        os.id || ("os_" + Utilities.getUuid()),
        os.numero || os.numeroOS || "",
        os.clienteNome || os.cliente || "",
        os.placa || (os.carro && os.carro.placa) || "",
        os.veiculoModelo || os.veiculo || "",
        os.status || "aberta",
        os.valorPecas || os.totalPecas || 0,
        os.valorServicos || os.totalServicos || 0,
        os.desconto || 0,
        os.valorTotal || os.total || 0,
        os.dataEntrada || os.dataAbertura || os.criadoEm || "",
        os.dataPrevisao || "",
        os.dataConclusao || os.dataFinalizacao || "",
        os.mecanicoResponsavel || os.mecanico || ""
      ];
    });
    writeRowsToSheet(sheetOS, rowsOS);
  }

  // 2. ABA CLIENTES
  if (Array.isArray(data.clientes)) {
    var sheetClientes = getOrCreateSheet(ss, "Clientes", [
      "ID", "Nome Completo", "Telefone / WhatsApp", "CPF / CNPJ", "E-mail", "Endereço", "Cidade", "Observações", "Data Cadastro"
    ]);
    var rowsClientes = data.clientes.map(function(c) {
      return [
        c.id || ("cli_" + Utilities.getUuid()),
        c.nome || "",
        c.telefone || c.celular || "",
        c.cpfCnpj || c.cpf || c.cnpj || "",
        c.email || "",
        (c.rua || c.endereco || "") + (c.numero ? ", " + c.numero : ""),
        c.cidade || "",
        c.observacoes || "",
        c.criadoEm || c.dataCadastro || ""
      ];
    });
    writeRowsToSheet(sheetClientes, rowsClientes);
  }

  // 3. ABA VEÍCULOS
  if (Array.isArray(data.carros)) {
    var sheetVeiculos = getOrCreateSheet(ss, "Veiculos", [
      "ID", "Placa", "Modelo", "Marca / Fabricante", "Ano", "Cor", "KM Atual", "ID Cliente", "Nome Cliente"
    ]);
    var rowsVeiculos = data.carros.map(function(v) {
      return [
        v.id || ("car_" + Utilities.getUuid()),
        v.placa || "",
        v.modelo || "",
        v.marca || "",
        v.ano || "",
        v.cor || "",
        v.km || v.quilometragem || 0,
        v.clienteId || "",
        v.clienteNome || ""
      ];
    });
    writeRowsToSheet(sheetVeiculos, rowsVeiculos);
  }

  // 4. ABA ESTOQUE DE PEÇAS & PRODUTOS
  if (Array.isArray(data.produtos)) {
    var sheetEstoque = getOrCreateSheet(ss, "Estoque_Produtos", [
      "ID", "Código / SKU", "Nome da Peça", "Marca", "Preço Custo (R$)", "Preço Venda (R$)", "Estoque Atual", "Estoque Mínimo", "Localização"
    ]);
    var rowsEstoque = data.produtos.map(function(p) {
      return [
        p.id || ("prod_" + Utilities.getUuid()),
        p.codigo || p.sku || "",
        p.nome || p.descricao || "",
        p.marca || "",
        p.precoCusto || p.custo || 0,
        p.precoVenda || p.preco || 0,
        p.estoqueAtual || p.quantidade || 0,
        p.estoqueMinimo || 0,
        p.localizacao || ""
      ];
    });
    writeRowsToSheet(sheetEstoque, rowsEstoque);
  }

  // 5. ABA SERVIÇOS
  if (Array.isArray(data.servicos)) {
    var sheetServicos = getOrCreateSheet(ss, "Servicos", [
      "ID", "Nome do Serviço", "Categoria", "Preço Base (R$)", "Tempo Estimado (Minutos)"
    ]);
    var rowsServicos = data.servicos.map(function(s) {
      return [
        s.id || ("serv_" + Utilities.getUuid()),
        s.nome || "",
        s.categoria || "",
        s.precoBase || s.preco || 0,
        s.tempoEstimado || 30
      ];
    });
    writeRowsToSheet(sheetServicos, rowsServicos);
  }

  // 6. ABA FINANCEIRO (LANCAMENTOS, RECEITAS, DESPESAS)
  if (Array.isArray(data.movimentacoesCaixa) || Array.isArray(data.despesas) || Array.isArray(data.vendas)) {
    var sheetFin = getOrCreateSheet(ss, "Financeiro_Lancamentos", [
      "ID", "Tipo (Receita/Despesa)", "Categoria / Plano", "Descrição", "Valor (R$)", "Vencimento", "Pagamento", "Status", "Forma Pagamento", "Conta"
    ]);
    var allFin = [];

    if (Array.isArray(data.movimentacoesCaixa)) {
      data.movimentacoesCaixa.forEach(function(m) {
        allFin.push([
          m.id || ("caixa_" + Utilities.getUuid()),
          m.tipo || "Receita",
          m.categoria || "Operacional",
          m.descricao || "",
          m.valor || 0,
          m.data || "",
          m.data || "",
          m.status || "Concluído",
          m.metodo || m.formaPagamento || "",
          m.contaBancaria || "Caixa Principal"
        ]);
      });
    }

    if (Array.isArray(data.despesas)) {
      data.despesas.forEach(function(d) {
        allFin.push([
          d.id || ("desp_" + Utilities.getUuid()),
          "Despesa",
          d.categoria || "Despesas Gerais",
          d.titulo || d.descricao || "",
          d.valor || 0,
          d.dataVencimento || d.data || "",
          d.dataPagamento || "",
          d.status || (d.pago ? "Pago" : "Pendente"),
          d.formaPagamento || "",
          d.conta || "Principal"
        ]);
      });
    }

    writeRowsToSheet(sheetFin, allFin);
  }

  // 7. ABA COTAÇÕES AVULSAS (ORÇAMENTOS RÁPIDOS)
  if (Array.isArray(data.cotacoesAvulsas)) {
    var sheetCotacoes = getOrCreateSheet(ss, "Cotacoes_Avulsas", [
      "ID", "Código", "Cliente", "Telefone", "Veículo / Placa", "Valor Total (R$)", "Status", "Validade", "Vendedor Responsável"
    ]);
    var rowsCotacoes = data.cotacoesAvulsas.map(function(cot) {
      return [
        cot.id || ("cot_" + Utilities.getUuid()),
        cot.codigo || "",
        cot.clienteNome || "",
        cot.clienteTelefone || "",
        (cot.veiculoModelo || "") + " (" + (cot.veiculoPlaca || "") + ")",
        cot.itens ? cot.itens.reduce(function(acc, it) { return acc + (it.valorUnitario * it.quantidade); }, 0) : 0,
        cot.status || "novo",
        cot.dataValidade || "",
        cot.vendedorResponsavel || ""
      ];
    });
    writeRowsToSheet(sheetCotacoes, rowsCotacoes);
  }

  // 8. ABA OCORRÊNCIAS DE RH & PONTO
  if (Array.isArray(data.rhOcorrencias)) {
    var sheetRH = getOrCreateSheet(ss, "Ocorrencias_RH", [
      "ID", "Colaborador ID", "Nome Colaborador", "Tipo", "Data", "Minutos Atraso", "Horas Perdidas", "Motivo / Justificativa", "Status"
    ]);
    var rowsRH = data.rhOcorrencias.map(function(r) {
      var horas = r.tipo === 'falta_injustificada' || r.tipo === 'falta_justificada' ? 8 : (r.minutosAtraso ? r.minutosAtraso / 60 : 0);
      return [
        r.id || ("rh_" + Utilities.getUuid()),
        r.colaboradorId || "",
        r.colaboradorNome || "",
        r.tipo || "",
        r.dataInicio || r.dataRegistro || "",
        r.minutosAtraso || 0,
        horas,
        r.motivo || r.observacao || "",
        r.status || "confirmado"
      ];
    });
    writeRowsToSheet(sheetRH, rowsRH);
  }

  // 9. ABA AGENDAMENTOS
  if (Array.isArray(data.compromissos)) {
    var sheetAgenda = getOrCreateSheet(ss, "Agendamentos", [
      "ID", "Cliente", "Veículo", "Data e Hora", "Serviço", "Status", "Observações"
    ]);
    var rowsAgenda = data.compromissos.map(function(ag) {
      return [
        ag.id || ("ag_" + Utilities.getUuid()),
        ag.clienteNome || ag.cliente || "",
        ag.veiculo || ag.placa || "",
        ag.dataHora || ag.data || "",
        ag.servico || ag.titulo || "",
        ag.status || "agendado",
        ag.observacoes || ""
      ];
    });
    writeRowsToSheet(sheetAgenda, rowsAgenda);
  }
}

// Gravação 100% em bloco (Batch Safe - Sem células órfãs)
function writeRowsToSheet(sheet, rows) {
  var lastRow = sheet.getLastRow();
  var maxCols = Math.max(sheet.getLastColumn(), (rows && rows[0]) ? rows[0].length : 1);
  if (lastRow > 1 && maxCols > 0) {
    sheet.getRange(2, 1, lastRow - 1, maxCols).clearContent();
  }
  if (rows && rows.length > 0 && rows[0] && rows[0].length > 0) {
    sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  }
}

// =========================================================================
// HELPERS UNIVERSAIS
// =========================================================================
function validateSecurityToken(e, payload) {
  var scriptSecret = PropertiesService.getScriptProperties().getProperty("API_SECRET") || "";
  if (!scriptSecret) return { valid: true };
  var providedToken = (payload && (payload.apiToken || payload.token)) || 
                      (e && e.parameter && (e.parameter.apiToken || e.parameter.token)) || "";
  if (providedToken === scriptSecret) return { valid: true };
  return { valid: false, error: "Acesso não autorizado: Token de Segurança (API Secret) inválido." };
}

function getFromCache(key) {
  try { return CacheService.getScriptCache().get(key); } catch (e) { return null; }
}

function putToCache(key, valueStr, ttl) {
  try {
    if (!valueStr || valueStr.length > 95000) return;
    CacheService.getScriptCache().put(key, valueStr, ttl || CACHE_TTL_SECONDS);
  } catch (e) {}
}

function invalidateDatabaseCache() {
  try { CacheService.getScriptCache().remove(CACHE_KEY_ROOT); } catch (e) {}
}

function getOrCreateSpreadsheet(folder) {
  try {
    var files = folder.getFilesByName(SPREADSHEET_BASE_NAME);
    if (files.hasNext()) return SpreadsheetApp.openById(files.next().getId());
  } catch (e) {}
  var newSs = SpreadsheetApp.create(SPREADSHEET_BASE_NAME);
  var ssFile = DriveApp.getFileById(newSs.getId());
  try { ssFile.moveTo(folder); } catch (e) { folder.addFile(ssFile); }
  return newSs;
}

function getOrCreateSheet(ss, sheetName, headers) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    var def = ss.getSheetByName("Página1") || ss.getSheetByName("Sheet1");
    if (def && ss.getSheets().length > 1) { try { ss.deleteSheet(def); } catch(e){} }
  }
  if (headers && sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setFontWeight("bold");
    headerRange.setBackground("#0F172A");
    headerRange.setFontColor("#FFFFFF");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function mergeDatabaseObjects(existing, incoming) {
  if (!existing) return incoming;
  if (!incoming) return existing;
  var result = {};
  for (var k in incoming) {
    result[k] = incoming[k];
  }

  if (typeof existing.contadorOS === 'number' && typeof incoming.contadorOS === 'number') {
    result.contadorOS = Math.max(existing.contadorOS, incoming.contadorOS);
  }
  if (typeof existing.contadorPedidoCompra === 'number' && typeof incoming.contadorPedidoCompra === 'number') {
    result.contadorPedidoCompra = Math.max(existing.contadorPedidoCompra, incoming.contadorPedidoCompra);
  }

  var collections = [
    'clientes', 'carros', 'leads', 'oportunidades', 'ordensServico',
    'fornecedores', 'produtos', 'servicos', 'usuarios', 'contasBancarias',
    'checkIns', 'compromissos', 'vendas', 'compras', 'pedidosCompra',
    'despesas', 'rhOcorrencias', 'movimentacoesCaixa', 'planoContas',
    'cotacoesAvulsas'
  ];

  collections.forEach(function(colKey) {
    var existList = Array.isArray(existing[colKey]) ? existing[colKey] : [];
    var incList = Array.isArray(incoming[colKey]) ? incoming[colKey] : [];
    
    var itemMap = {};
    existList.forEach(function(item) { if (item && item.id) itemMap[item.id] = item; });
    incList.forEach(function(item) {
      if (item && item.id) {
        var baseItem = itemMap[item.id] || {};
        var merged = {};
        for (var p in baseItem) { merged[p] = baseItem[p]; }
        for (var p2 in item) { merged[p2] = item[p2]; }
        itemMap[item.id] = merged;
      }
    });

    var mergedList = [];
    for (var idKey in itemMap) { mergedList.push(itemMap[idKey]); }
    result[colKey] = mergedList;
  });

  result.ultimoBackup = new Date().toISOString();
  return result;
}

function getCarcontrolFolders() {
  var rootFolder = getOrCreateFolder(ROOT_FOLDER_NAME);
  return {
    root: rootFolder,
    data: getOrCreateFolder(DATA_FOLDER_NAME, rootFolder),
    backup: getOrCreateFolder(BACKUP_FOLDER_NAME, rootFolder),
    media: getOrCreateFolder(MEDIA_FOLDER_NAME, rootFolder)
  };
}

function getOrCreateFolder(folderName, parentFolder) {
  var target = parentFolder ? parentFolder : DriveApp;
  var folders = target.getFoldersByName(folderName);
  if (folders.hasNext()) return folders.next();
  return parentFolder ? parentFolder.createFolder(folderName) : DriveApp.createFolder(folderName);
}

function setupDailyBackupTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === "runDailyBackup") return;
  }
  ScriptApp.newTrigger("runDailyBackup").timeBased().everyDays(1).atHour(0).create();
}

function runDailyBackup() {
  try {
    var folders = getCarcontrolFolders();
    var ss = getOrCreateSpreadsheet(folders.data);
    var timestamp = formatDate(new Date());

    DriveApp.getFileById(ss.getId()).makeCopy("BACKUP_SHEETS_" + timestamp, folders.backup);

    var files = folders.data.getFilesByName(ROOT_FILE_NAME);
    if (files.hasNext()) {
      var rootFile = files.next();
      rootFile.makeCopy("BACKUP_JSON_" + timestamp + ".json", folders.backup);
    }
  } catch (e) {}
}

function jsonResponse(obj, statusCode) {
  var isErr = obj && (obj.status === "error" || obj.status === "unauthorized");
  var response = {
    success: !isErr,
    status: isErr ? (obj.status || "error") : "success",
    statusCode: statusCode || (isErr ? 400 : 200),
    timestamp: new Date().toISOString()
  };
  if (obj) {
    for (var prop in obj) {
      response[prop] = obj[prop];
    }
  }
  return ContentService.createTextOutput(JSON.stringify(response)).setMimeType(ContentService.MimeType.JSON);
}

function formatDate(date) {
  var pad = function(n) { return n < 10 ? '0' + n : n; };
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) + "_" + pad(date.getHours()) + "-" + pad(date.getMinutes());
}

// =========================================================================
// FUNÇÃO DE TESTE MANUAL (Clique em "Executar" para testar no Google Apps Script)
// =========================================================================
function testPing() {
  var output = doGet({ parameter: { action: "ping" } });
  Logger.log("Resultado do Teste Ping:");
  Logger.log(output.getContent());
}
`;

