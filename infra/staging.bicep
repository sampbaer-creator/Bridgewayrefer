targetScope = 'resourceGroup'

@description('Unique lowercase suffix, used for staging resources only.')
@minLength(5)
@maxLength(12)
param suffix string
param location string = resourceGroup().location
param registryName string
param registryResourceGroup string
@description('Digest including sha256: prefix. Promote review-approved immutable digests.')
param apiDigest string
param webDigest string
param founderEmail string
param tenantId string
param microsoftClientId string
param stagingAdminObjectId string
param googleClientId string = ''
param stripeWorkspaceTestPrice string
param stripeManagedCallingTestPrice string = ''
@secure()
param microsoftClientSecret string
@secure()
param googleClientSecret string = ''
@secure()
param stripeTestKey string
@secure()
param stripeTestWebhookSecret string
@description('Enable only after registering providers and approving ongoing probe cost.')
param enableAvailability bool = false

var prefix = 'bw-stage-${suffix}'
var apiName = '${prefix}-api'
var webName = '${prefix}-web'
var dbName = 'bridgeway-staging'
var tags = { environment: 'staging' }

resource registry 'Microsoft.ContainerRegistry/registries@2023-07-01' existing = {
  name: registryName
  scope: resourceGroup(registryResourceGroup)
}

resource environment 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: prefix
  location: location
  tags: tags
  properties: {
    appLogsConfiguration: { destination: 'azure-monitor' }
  }
}

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = [for name in ['api', 'image-pull', 'deploy']: {
  name: '${prefix}-${name}'
  location: location
  tags: tags
}]

module pull './registry-pull.bicep' = {
  name: 'staging-image-pull'
  scope: resourceGroup(registryResourceGroup)
  params: { registryName: registryName, principalIds: [identity[1].properties.principalId, identity[2].properties.principalId] }
}

resource cosmos 'Microsoft.DocumentDB/databaseAccounts@2024-11-15' = {
  name: prefix
  location: location
  kind: 'GlobalDocumentDB'
  tags: tags
  properties: {
    databaseAccountOfferType: 'Standard'
    capabilities: [{ name: 'EnableServerless' }]
    locations: [{ locationName: location, failoverPriority: 0 }]
    disableLocalAuth: true
    minimalTlsVersion: 'Tls12'
    consistencyPolicy: { defaultConsistencyLevel: 'Session' }
    // Point-in-time restore for the last 7 days (no extra charge on the 7-day tier).
    backupPolicy: { type: 'Continuous', continuousModeProperties: { tier: 'Continuous7Days' } }
  }
}

resource database 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases@2024-11-15' = {
  parent: cosmos
  name: dbName
  properties: { resource: { id: dbName } }
}

var containers = [
  { name: 'card-directory', paths: ['/id'], defaultTtl: null }
  { name: 'business-operations', paths: ['/businessId'], defaultTtl: -1 }
]

resource storage 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2024-11-15' = [for container in containers: {
  name: container.name
  parent: database
  properties: {
    resource: {
      id: container.name
      partitionKey: { paths: container.paths, kind: 'Hash' }
      defaultTtl: container.defaultTtl
    }
  }
}]

resource cosmosAccess 'Microsoft.DocumentDB/databaseAccounts/sqlRoleAssignments@2024-11-15' = {
  parent: cosmos
  name: guid(database.id, identity[0].id, 'data-contributor')
  properties: {
    principalId: identity[0].properties.principalId
    scope: database.id
    roleDefinitionId: '${cosmos.id}/sqlRoleDefinitions/00000000-0000-0000-0000-000000000002'
  }
}

resource vault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: '${prefix}-kv'
  location: location
  tags: tags
  properties: {
    tenantId: subscription().tenantId
    sku: { name: 'standard', family: 'A' }
    enableRbacAuthorization: true
    enablePurgeProtection: true
    softDeleteRetentionInDays: 7
  }
}

resource key 'Microsoft.KeyVault/vaults/keys@2023-07-01' = {
  name: 'cookie-protection'
  parent: vault
  properties: { kty: 'RSA', keySize: 2048, keyOps: ['wrapKey', 'unwrapKey'] }
}

resource keyAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(key.id, identity[0].id, 'wrap')
  scope: key
  properties: {
    principalId: identity[0].properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', 'e147488a-f6f5-4113-8e2d-b22465e65bf6')
  }
}

var origin = 'https://${webName}.${environment.properties.defaultDomain}'
resource api 'Microsoft.App/containerApps@2025-07-01' = {
  name: apiName
  location: location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${identity[0].id}': {}
      '${identity[1].id}': {}
    }
  }
  properties: {
    environmentId: environment.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: { external: false, targetPort: 8080, allowInsecure: false }
      registries: [{ server: registry.properties.loginServer, identity: identity[1].id }]
      secrets: [
        { name: 'microsoft-client', value: microsoftClientSecret }
        { name: 'stripe-test-key', value: stripeTestKey }
        { name: 'stripe-webhook', value: stripeTestWebhookSecret }
        ...(!empty(googleClientSecret) ? [{ name: 'google-client', value: googleClientSecret }] : [])
      ]
    }
    template: {
      scale: { minReplicas: 0, maxReplicas: 2 }
      containers: [{
        name: 'api'
        image: '${registry.properties.loginServer}/bridgeway-api@${apiDigest}'
        resources: { cpu: json('0.25'), memory: '0.5Gi' }
        probes: [
          { type: 'Startup', httpGet: { path: '/health', port: 8080 }, periodSeconds: 5, failureThreshold: 12 }
          { type: 'Readiness', httpGet: { path: '/health/cosmos', port: 8080 }, periodSeconds: 10 }
          { type: 'Liveness', httpGet: { path: '/health', port: 8080 }, periodSeconds: 15 }
        ]
        env: [
          { name: 'AZURE_CLIENT_ID', value: identity[0].properties.clientId }
          { name: 'Cosmos__Endpoint', value: cosmos.properties.documentEndpoint }
          { name: 'Cosmos__Database', value: dbName }
          { name: 'DataProtection__KeyVaultKeyUri', value: '${vault.properties.vaultUri}keys/${key.name}' }
          { name: 'Bridgewayrefer__PublicOrigin', value: origin }
          { name: 'Bridgewayrefer__TenantId', value: tenantId }
          { name: 'Bridgewayrefer__ClientId', value: microsoftClientId }
          { name: 'Bridgewayrefer__ClientSecret', secretRef: 'microsoft-client' }
          { name: 'Bridgewayrefer__PlatformAdminObjectIds__0', value: stagingAdminObjectId }
          { name: 'Bridgewayrefer__AllowStripeTestMode', value: 'true' }
          { name: 'Bridgewayrefer__RequireStripeTestMode', value: 'true' }
          { name: 'Bridgewayrefer__StripeSecretKey', secretRef: 'stripe-test-key' }
          { name: 'Bridgewayrefer__StripeWebhookSecret', secretRef: 'stripe-webhook' }
          { name: 'Bridgewayrefer__StripePriceId', value: stripeWorkspaceTestPrice }
          { name: 'Bridgewayrefer__ManagedCallingStripePriceId', value: stripeManagedCallingTestPrice }
          { name: 'Bridgewayrefer__AlertWorkerEnabled', value: 'false' }
          ...(!empty(googleClientSecret) ? [
            { name: 'Authentication__Google__ClientId', value: googleClientId }
            { name: 'Authentication__Google__ClientSecret', secretRef: 'google-client' }
          ] : [])
        ]
      }]
    }
  }
  dependsOn: [pull, cosmosAccess, keyAccess, storage]
}

resource web 'Microsoft.App/containerApps@2025-07-01' = {
  name: webName
  location: location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${identity[1].id}': {} }
  }
  properties: {
    environmentId: environment.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: { external: true, targetPort: 3000, allowInsecure: false }
      registries: [{ server: registry.properties.loginServer, identity: identity[1].id }]
    }
    template: {
      // Mirrors infra/production-runtime.env: scale to zero 60 seconds after the last request.
      scale: { minReplicas: 0, maxReplicas: 2, cooldownPeriod: 60 }
      containers: [{
        name: 'web'
        image: '${registry.properties.loginServer}/bridgeway-web@${webDigest}'
        resources: { cpu: json('0.25'), memory: '0.5Gi' }
        probes: [{ type: 'Readiness', httpGet: { path: '/', port: 3000 }, periodSeconds: 10 }]
        env: [{ name: 'BRIDGEWAY_API_ORIGIN', value: 'https://${api.properties.configuration.ingress.fqdn}' }]
      }]
    }
  }
}

resource deployTargets 'Microsoft.App/containerApps@2025-07-01' existing = [for name in [apiName, webName]: {
  name: name
}]

resource deployAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = [for (name, index) in [apiName, webName]: {
  name: guid(resourceGroup().id, name, identity[2].id, 'app-deploy')
  scope: deployTargets[index]
  properties: {
    principalId: identity[2].properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '358470bc-b998-42bd-ab17-a7e34c199c0f')
  }
  dependsOn: [api, web]
}]

module monitoring './monitoring.bicep' = {
  name: 'staging-monitoring'
  params: {
    name: prefix
    location: location
    environmentName: environment.name
    apiId: api.id
    webId: web.id
    cosmosId: cosmos.id
    founderEmail: founderEmail
    availabilityUrl: enableAvailability ? '${origin}/health' : ''
  }
}

output stagingOrigin string = origin
output deploymentClientId string = identity[2].properties.clientId
output deploymentIdentityName string = identity[2].name
