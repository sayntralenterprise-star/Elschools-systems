<?php

return [
    'licensing' => [
        'key_id' => env('EMP_LICENSING_KEY_ID', 'emp-lic-ed25519-dev-01'),
        // Dev-only fallback seed keypair matching emp-core; production MUST inject EMP_LICENSING_ED25519_PRIVATE_KEY_B64 via Dokploy secrets.
        'private_key_b64' => env(
            'EMP_LICENSING_ED25519_PRIVATE_KEY_B64',
            'JZLmZ2kws8b+90eTTw0wP6dOrFdHQXc+gzzlw5mhRdokONBCflkfEaNAH6Fu8SfXdQPw94EwchvmpEbH6nTwKg=='
        ),
        'public_key_b64' => env(
            'EMP_LICENSING_ED25519_PUBLIC_KEY_B64',
            'JDjQQn5ZHxGjQB+hbvEn13UD8PeBMHIb5qRGx+p08Co='
        ),
        'key_pepper' => env('EMP_LICENSING_KEY_PEPPER', 'emp-dev-licence-pepper-change-in-prod'),
    ],

    // ADM-003: Web servers hold ONLY public verifying keys for software releases; private signing keys live strictly offline / in CI HSM.
    'updates' => [
        'r2_public_base_url' => env('EMP_R2_RELEASES_PUBLIC_URL', 'https://releases.emp.example'),
        'publish_token' => env('EMP_UPDATES_PUBLISH_TOKEN', 'emp-dev-release-publisher-token'),
        'public_keys' => [
            'emp-upd-ed25519-dev-01' => env(
                'EMP_UPDATES_ED25519_PUBLIC_KEY_B64',
                'NlurNiJBAq3XccRdiEiYnXrANpAykVqOGKndAzZLDzc='
            ),
        ],
    ],

    'auth' => [
        'jwt_secret' => env('EMP_JWT_SECRET', 'emp-dev-installation-jwt-secret-change-in-prod'),
        'jwt_ttl_seconds' => (int) env('EMP_JWT_TTL_SECONDS', 86400 * 30),
        'admin_token' => env('EMP_CLOUD_ADMIN_TOKEN', 'emp-dev-cloud-admin-token'),
        'min_app_versions' => [
            'desktop-windows' => env('EMP_MIN_DESKTOP_VERSION', '0.1.0'),
            'mobile-android' => env('EMP_MIN_MOBILE_ANDROID_VERSION', '0.1.0'),
            'mobile-ios' => env('EMP_MIN_MOBILE_IOS_VERSION', '0.1.0'),
        ],
    ],

    // Cloudflare R2 object storage configuration (explicitly NOT AWS S3).
    'r2' => [
        'account_id' => env('EMP_R2_ACCOUNT_ID', 'dev-cloudflare-r2-account'),
        'bucket' => env('EMP_R2_BUCKET', 'emp-school-cloud'),
        'access_key_id' => env('EMP_R2_ACCESS_KEY_ID', 'dev-r2-access-key'),
        'secret_access_key' => env('EMP_R2_SECRET_ACCESS_KEY', 'dev-r2-secret-key'),
        'endpoint' => env('EMP_R2_ENDPOINT', 'https://dev-cloudflare-r2-account.r2.cloudflarestorage.com'),
        'presign_ttl_seconds' => (int) env('EMP_R2_PRESIGN_TTL', 900),
    ],

    'cloud_packages' => [
        'starter' => [
            'storage_limit_bytes' => 10 * 1024 * 1024 * 1024,
            'sync_enabled' => false,
            'mobile_access_included' => false,
            'remote_access_enabled' => false,
        ],
        'standard' => [
            'storage_limit_bytes' => 50 * 1024 * 1024 * 1024,
            'sync_enabled' => false,
            'mobile_access_included' => false,
            'remote_access_enabled' => false,
        ],
        'professional' => [
            'storage_limit_bytes' => 200 * 1024 * 1024 * 1024,
            'sync_enabled' => true,
            'mobile_access_included' => true,
            'remote_access_enabled' => true,
        ],
        'enterprise' => [
            'storage_limit_bytes' => 1024 * 1024 * 1024 * 1024,
            'sync_enabled' => true,
            'mobile_access_included' => true,
            'remote_access_enabled' => true,
        ],
    ],

    'billing' => [
        'webhook_secrets' => [
            'mobile_money' => env('EMP_MOMO_WEBHOOK_SECRET', 'emp-dev-momo-webhook-secret'),
            'card' => env('EMP_CARD_WEBHOOK_SECRET', 'emp-dev-card-webhook-secret'),
        ],
        'webhook_replay_window_seconds' => (int) env('EMP_WEBHOOK_REPLAY_WINDOW', 300),
        'default_tax_rate_bps' => (int) env('EMP_DEFAULT_TAX_RATE_BPS', 1800),
        'ai_packages' => [
            'ai_starter' => [
                'credits_included' => 1000,
                'enabled_agents' => ['communication', 'reporting'],
            ],
            'ai_standard' => [
                'credits_included' => 5000,
                'enabled_agents' => ['academic', 'finance', 'communication', 'reporting'],
            ],
            'ai_professional' => [
                'credits_included' => 20000,
                'enabled_agents' => ['academic', 'finance', 'admin', 'communication', 'teaching', 'reporting'],
            ],
            'ai_enterprise' => [
                'credits_included' => 100000,
                'enabled_agents' => ['academic', 'finance', 'admin', 'communication', 'teaching', 'reporting'],
            ],
        ],
    ],

    'vendor_admin' => [
        'token' => env('EMP_VENDOR_ADMIN_TOKEN', 'emp-dev-vendor-admin-token'),
    ],

    // AI Gateway & LiteLLM routing stay strictly server-side; desktop never holds provider keys (AI-001).
    'ai' => [
        'litellm_base_url' => env('EMP_LITELLM_BASE_URL', ''),
        'litellm_api_key' => env('EMP_LITELLM_API_KEY', ''),
        'model_tiers' => [
            'fast' => env('EMP_AI_FAST_MODEL', 'gemini/gemini-2.5-flash'),
            'reasoning' => env('EMP_AI_REASONING_MODEL', 'anthropic/claude-sonnet-4'),
            'fallback' => env('EMP_AI_FALLBACK_MODEL', 'openai/gpt-4o-mini'),
        ],
        'agent_weights' => [
            'communication' => 2,
            'admin' => 2,
            'teaching' => 3,
            'academic' => 4,
            'finance' => 4,
            'reporting' => 5,
        ],
    ],
];
