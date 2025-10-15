"""
CORS設定ファイル
allow_credentials=Trueの場合、allow_originsには具体的なドメインを指定する必要があります
"""
import os

# 環境変数からCORS設定を取得
def get_allowed_origins():
    """
    ドメインベースの環境変数からCORS許可オリジンを構築
    
    環境変数:
    - CORS_DOMAINS: カンマ区切りのドメインリスト（例: "localhost,example.com"）
    - CORS_IS_LOCAL: ローカル環境フラグ（true=http, false=https）
    - CORS_PORTS: カンマ区切りのポートリスト（ローカル時のみ使用）
    
    例:
    CORS_DOMAINS="localhost,host.docker.internal"
    CORS_IS_LOCAL="true"  
    CORS_PORTS="3000,5173"
    """
    # 既存のCORS_ORIGINS環境変数があればそれを優先（後方互換性）
    legacy_origins = _get_legacy_origins()
    if legacy_origins:
        return legacy_origins
    
    # ドメインベースの設定を構築
    domain_origins = _build_domain_based_origins()
    if domain_origins:
        return domain_origins
    
    # デフォルト値を返す
    return _get_default_origins()


def _get_legacy_origins():
    """既存のCORS_ORIGINS環境変数から設定を取得"""
    cors_origins_env = os.getenv("CORS_ORIGINS", "")
    if not cors_origins_env:
        return None
    
    return [origin.strip() for origin in cors_origins_env.split(",") if origin.strip()]


def _build_domain_based_origins():
    """ドメインベースの環境変数からオリジンリストを構築"""
    domains_env = os.getenv("CORS_DOMAINS", "")
    if not domains_env:
        return None
    
    domains = [domain.strip() for domain in domains_env.split(",") if domain.strip()]
    is_local = os.getenv("CORS_IS_LOCAL", "true").lower() == "true"
    protocol = "http" if is_local else "https"
    
    if is_local:
        return _build_local_origins(domains, protocol)
    else:
        return _build_production_origins(domains, protocol)


def _build_local_origins(domains, protocol):
    """ローカル環境用のオリジンリストを構築"""
    ports_env = os.getenv("CORS_PORTS", "")
    
    if ports_env:
        ports = [port.strip() for port in ports_env.split(",") if port.strip()]
    else:
        ports = ["3000", "3001", "5173"]  # デフォルトポート
    
    origins = []
    for domain in domains:
        for port in ports:
            origins.append(f"{protocol}://{domain}:{port}")
    
    return origins


def _build_production_origins(domains, protocol):
    """本番環境用のオリジンリストを構築（ポートなし）"""
    return [f"{protocol}://{domain}" for domain in domains]


def _get_default_origins():
    """デフォルトのオリジンリスト（開発環境用）"""
    return [
        "http://localhost:3000",  # React開発サーバー
        "http://localhost:3001",  # 別ポート
        "http://localhost:5173",  # Vite開発サーバー
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
        "http://127.0.0.1:5173",  # Vite開発サーバー
        "http://host.docker.internal:3000",  # Docker環境でのmacOS開発
        "http://host.docker.internal:3001",  # Docker環境でのmacOS開発（別ポート）
        "http://host.docker.internal:5173",  # Docker環境でのVite開発サーバー
    ]

ALLOWED_ORIGINS = get_allowed_origins()

# 許可するHTTPメソッド
ALLOWED_METHODS = [
    "GET",
    "POST",
    "PUT",
    "DELETE",
    "PATCH",
    "OPTIONS",
]

# 許可するヘッダー
ALLOWED_HEADERS = [
    "Accept",
    "Accept-Language",
    "Content-Language",
    "Content-Type",
    "Authorization",
    "X-Requested-With",
]

# Credentialsを許可するかどうか（環境変数から取得、デフォルトはTrue）
ALLOW_CREDENTIALS = os.getenv("CORS_ALLOW_CREDENTIALS", "true").lower() == "true"

# プリフライトリクエストの最大キャッシュ時間（秒）
MAX_AGE = int(os.getenv("CORS_MAX_AGE", "600"))

# 環境変数の設定例:

# ドメインベース設定（推奨）:
# 開発環境:
# CORS_DOMAINS="localhost,host.docker.internal"
# CORS_IS_LOCAL="true"
# CORS_PORTS="3000,5173"

# 本番環境:
# CORS_DOMAINS="yourdomain.com,www.yourdomain.com"
# CORS_IS_LOCAL="false"

# 既存のURL指定（後方互換性）:
# CORS_ORIGINS="http://localhost:3000,https://yourdomain.com,https://www.yourdomain.com"

# その他の設定:
# CORS_ALLOW_CREDENTIALS="true"
# CORS_MAX_AGE="600"
