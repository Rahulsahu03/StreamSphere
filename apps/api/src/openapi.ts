export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'StreamSphere OTT Platform API',
    version: '1.0.0',
    description:
      'Versioned REST API for StreamSphere — Video Content, Playback Entitlements & Subscription Platform.',
  },
  servers: [
    { url: 'http://localhost:4000/api/v1', description: 'Local Development' },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'SUBSCRIPTION_EXPIRED' },
              message: { type: 'string', example: 'Your subscription has expired.' },
              requestId: { type: 'string' },
            },
          },
        },
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 20 },
          total: { type: 'integer', example: 22 },
          totalPages: { type: 'integer', example: 2 },
        },
      },
    },
  },
  paths: {
    '/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new Viewer account',
        responses: { '201': { description: 'Account created with Free subscription' }, '409': { description: 'Email already exists' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Login with email and password (issues JWT access + rotating refresh token)',
        responses: { '200': { description: 'Authenticated' }, '401': { description: 'Invalid credentials' } },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Authentication'],
        summary: 'Rotate refresh token with reuse detection',
        responses: { '200': { description: 'New token pair' }, '401': { description: 'Token revoked or expired' } },
      },
    },
    '/catalog': {
      get: {
        tags: ['Catalog'],
        summary: 'Browse, filter, search, and paginate catalog titles',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
          { name: 'type', in: 'query', schema: { type: 'string', enum: ['MOVIE', 'SERIES'] } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'genre', in: 'query', schema: { type: 'string' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Paginated catalog response' } },
      },
      post: {
        tags: ['Catalog'],
        summary: 'Create new catalog title (CONTENT_EDITOR or ADMIN)',
        security: [{ BearerAuth: [] }],
        responses: { '201': { description: 'Created' }, '403': { description: 'Forbidden' } },
      },
    },
    '/catalog/{idOrSlug}': {
      get: {
        tags: ['Catalog'],
        summary: 'Get full content details, metadata, episodes, and renditions',
        parameters: [{ name: 'idOrSlug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Content detail' }, '404': { description: 'Not found' } },
      },
    },
    '/media/upload': {
      post: {
        tags: ['Media & Processing'],
        summary: 'Upload master video and enqueue FFmpeg/Mock transcoding job (CONTENT_EDITOR or ADMIN)',
        security: [{ BearerAuth: [] }],
        responses: { '201': { description: 'Asset & ProcessingJob created' }, '422': { description: 'Invalid media' } },
      },
    },
    '/media/jobs': {
      get: {
        tags: ['Media & Processing'],
        summary: 'List transcoding processing jobs (MEDIA_OPS or ADMIN)',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Processing job list' } },
      },
    },
    '/media/jobs/{id}/retry': {
      post: {
        tags: ['Media & Processing'],
        summary: 'Retry a failed processing job safely (MEDIA_OPS or ADMIN)',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Job requeued' } },
      },
    },
    '/playback/authorize': {
      post: {
        tags: ['Playback'],
        summary: 'Authorize playback, enforce subscription/entitlement & device/stream limits, issue short-lived token',
        security: [{ BearerAuth: [] }],
        responses: {
          '201': { description: 'Playback session & signed stream URL issued' },
          '403': { description: 'SUBSCRIPTION_EXPIRED, ENTITLEMENT_REQUIRED, or DEVICE_LIMIT_EXCEEDED' },
          '429': { description: 'CONCURRENT_SESSION_LIMIT' },
        },
      },
    },
    '/playback/progress': {
      post: {
        tags: ['Playback'],
        summary: 'Idempotent watch progress synchronization with out-of-order guard',
        security: [{ BearerAuth: [] }],
        responses: { '200': { description: 'Progress synced' } },
      },
    },
    '/playback/stream/{sessionId}/{quality}/{filename}': {
      get: {
        tags: ['Playback'],
        summary: 'Protected Media Gateway — verifies short-lived token, active session, and current entitlement on every request',
        parameters: [
          { name: 'sessionId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'quality', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'filename', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'token', in: 'query', required: true, schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'HLS manifest or segment' }, '401': { description: 'Token invalid/revoked' }, '403': { description: 'Subscription expired' } },
      },
    },
    '/subscriptions/plans': {
      get: { tags: ['Subscriptions'], summary: 'List available subscription plans', responses: { '200': { description: 'Plans' } } },
    },
    '/subscriptions/subscribe': {
      post: {
        tags: ['Subscriptions'],
        summary: 'Activate sandbox subscription (SANDBOX_MOCK)',
        security: [{ BearerAuth: [] }],
        responses: { '201': { description: 'Subscription activated' } },
      },
    },
    '/playlists': {
      get: { tags: ['Playlists'], summary: 'List current user playlists', security: [{ BearerAuth: [] }], responses: { '200': { description: 'Playlists' } } },
      post: { tags: ['Playlists'], summary: 'Create playlist', security: [{ BearerAuth: [] }], responses: { '201': { description: 'Created' } } },
    },
    '/watch/history': {
      get: { tags: ['Watch History'], summary: 'Get paginated watch history', security: [{ BearerAuth: [] }], responses: { '200': { description: 'History' } } },
    },
    '/devices': {
      get: { tags: ['Devices'], summary: 'List registered devices', security: [{ BearerAuth: [] }], responses: { '200': { description: 'Devices' } } },
    },
    '/admin/analytics': {
      get: { tags: ['Analytics & Admin'], summary: 'Platform & viewing analytics (ADMIN or SUBSCRIPTION_SUPPORT)', security: [{ BearerAuth: [] }], responses: { '200': { description: 'Analytics' } } },
    },
  },
};
