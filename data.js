/* data.js - fake data for the prototype, as plain JS objects.
   Loaded before app.js, which reads it from window.APP_DATA.
   app.js copies `tools`, `sources` and `tavily` into the browser's localStorage so that
   changes made on one page (connecting PathFactory in Tools) show on the other (Knowledge).
   "Reset demo data" at the bottom of each page goes back to what is written here. */

window.APP_DATA = {
  product: { name: 'Agent creator' },

  agent: {
    name: 'Kaltura sales agent',
    version: 'v7',
    versions: ['v7', 'v6', 'v5'],
    interactions: { used: 3, limit: 20 }
  },

  user: { name: 'Patrick Lorimer' },

  // Agent creator tabs. Only the tabs with `href` are screens of this prototype.
  tabs: [
    { id: 'overview',   label: 'Overview' },
    { id: 'knowledge',  label: 'Knowledge', href: 'knowledge.html' },
    { id: 'playbook',   label: 'Playbook' },
    { id: 'experience', label: 'Experience' },
    { id: 'analytics',  label: 'Analytics' },
    { id: 'tools',      label: 'Tools', href: 'index.html' },
    { id: 'advanced',   label: 'Advanced' }
  ],

  // Tool types. `icon` must be a 24px icon name from ds/DS-GUIDE.md.
  toolTypes: {
    webhook:     { label: 'Webhook',     icon: 'webhook' },
    mcp:         { label: 'MCP',         icon: 'bolt' },
    integration: { label: 'Integration', icon: 'integrations' }
  },

  // Tools connected to this agent.
  // Tavily is pre-built: it is always there, runs on Kaltura's API key and can't be deleted.
  tools: [
    { id: 'tavily', type: 'mcp', name: 'Tavily Search & Web Ingestion', initials: 'TV', prebuilt: true, status: 'connected' },
    { id: 'submit_customer_inquiry', type: 'webhook', name: 'submit_customer_inquiry', workflows: 0 },
    { id: 'customerInquiryWebhook', type: 'webhook', name: 'customerInquiryWebhook', workflows: 1 }
  ],

  // Tavily API key: 'kaltura' (default, managed by Kaltura) or 'own' (the customer's key).
  tavily: { keyMode: 'kaltura', ownKey: '' },

  // Integration catalog shown in "Add integration". Only PathFactory is wired in this prototype.
  integrations: [
    { id: 'pathfactory', name: 'PathFactory', initials: 'PF', desc: 'Content intelligence and B2B journey engine', wired: true },
    { id: 'salesforce',  name: 'Salesforce',  initials: 'SF', desc: 'CRM and customer success platform' },
    { id: 'hubspot',     name: 'HubSpot',     initials: 'HS', desc: 'Marketing, sales and service platform' },
    { id: 'jira',        name: 'Jira',        initials: 'JI', desc: 'Project and issue tracking platform' },
    { id: 'twilio',      name: 'Twilio',      initials: 'TW', desc: 'Programmable voice and SMS' }
  ],

  // Sample values that prefill the connection forms (a pre-configured account).
  pathfactorySample: {
    clientId: 'pf_client_prod_84920',
    appId: 'are-revenue-agent-kaltura',
    contextUuid: 'c8f3b140-5a9e-4e81-a204-792db8341201',
    region: 'us',
    assets: 140
  },
  customMcpSample: {
    name: 'Internal Enterprise Knowledge MCP',
    transport: 'http',
    url: 'https://mcp-gateway.corp.kaltura.com/v1/sse',
    secret: 'corp_mcp_prod_secret_token',
    discovered: 'Discovered 4 tools and 2 prompts.'
  },

  // Choices for the form selects and segmented buttons.
  options: {
    regions: [
      { value: 'us', label: 'US Production (api.pathfactory.com)' },
      { value: 'eu', label: 'EU Production' }
    ],
    transports: [
      { value: 'http', label: 'Streamable HTTP (recommended)' },
      { value: 'sse',  label: 'Server-sent events (SSE)' }
    ],
    depth: [
      { value: '0', label: 'This page only' },
      { value: '1', label: '1 level of sub-pages' },
      { value: '3', label: '3 levels of sub-pages' },
      { value: '5', label: '5 levels of sub-pages' }
    ],
    maxPages: [
      { value: '50',  label: 'Up to 50 pages' },
      { value: '100', label: 'Up to 100 pages' },
      { value: '250', label: 'Up to 250 pages' },
      { value: '500', label: 'Up to 500 pages' }
    ],
    cadence: [
      { value: 'manual',  label: 'Manual',  short: 'Manual sync' },
      { value: 'daily',   label: 'Daily',   short: 'Re-syncs daily' },
      { value: 'weekly',  label: 'Weekly',  short: 'Re-syncs weekly' },
      { value: 'monthly', label: 'Monthly', short: 'Re-syncs monthly' }
    ],
    toolFilter: [
      { value: 'all',         label: 'All tool types' },
      { value: 'webhook',     label: 'Webhook' },
      { value: 'mcp',         label: 'MCP' },
      { value: 'integration', label: 'Integration' }
    ],
    mediaFilter: [
      { value: 'all',      label: 'All media types' },
      { value: 'video',    label: 'Video' },
      { value: 'document', label: 'Document' }
    ]
  },

  // Knowledge > External sources. `toolId` points at the tool that syncs the source.
  // status: 'synced' | 'syncing'. `frozen` keeps a demo row in its state (it never finishes).
  sources: [
    { id: 'src-corp', kind: 'web', toolId: 'tavily', name: 'https://corp.kaltura.com/',
      status: 'synced', count: 84, lastSynced: '2 hours ago', depth: '3', maxPages: '100', cadence: 'weekly' },
    { id: 'src-knowledge', kind: 'web', toolId: 'tavily', name: 'https://knowledge.kaltura.com/',
      status: 'synced', count: 142, lastSynced: 'Yesterday, 14:30', depth: '5', maxPages: '250', cadence: 'weekly' },
    { id: 'src-vimeo', kind: 'web', toolId: 'tavily', name: 'https://vimeo.com/channel/demo',
      status: 'syncing', frozen: true, count: 0, lastSynced: '', depth: '1', maxPages: '50', cadence: 'manual' }
  ],

  // Knowledge > Media manager (unchanged screen, shown for context). `icon` is a 24px icon name.
  media: {
    total: 816,
    items: [
      { name: 'Global knowledge of rockets',   type: 'Folder',   icon: 'folder' },
      { name: 'Demystifying Kaltura add-ons',  type: 'Video',    icon: 'video' },
      { name: 'Kaltura Training',              type: 'Video',    icon: 'video' },
      { name: 'Roadmap 2023.pdf',              type: 'Document', icon: 'pdf' }
    ]
  }
};
