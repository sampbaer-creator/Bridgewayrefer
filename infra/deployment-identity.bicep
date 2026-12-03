targetScope = 'resourceGroup'

@description('Unique name for a new deployment identity. Existing identities are not modified.')
param identityName string
param location string = resourceGroup().location
param apiAppName string
param webAppName string
param registryName string
param registryResourceGroup string
@description('Exact GitHub OIDC subject verified for the protected production environment.')
param githubSubject string

resource api 'Microsoft.App/containerApps@2024-03-01' existing = { name: apiAppName }
resource web 'Microsoft.App/containerApps@2024-03-01' existing = { name: webAppName }

resource deployer 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: identityName
  location: location
}

resource federation 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  name: 'github-production'
  parent: deployer
  properties: {
    issuer: 'https://token.actions.githubusercontent.com'
    subject: githubSubject
    audiences: ['api://AzureADTokenExchange']
  }
}

resource rolloutRole 'Microsoft.Authorization/roleDefinitions@2022-04-01' = {
  name: guid(resourceGroup().id, 'bridgeway-app-rollout')
  properties: {
    roleName: 'BridgeWay app rollout (${resourceGroup().name})'
    description: 'Inspect and update approved Container Apps and deactivate revisions during rollback.'
    type: 'CustomRole'
    assignableScopes: [resourceGroup().id]
    permissions: [{
      actions: [
        'Microsoft.App/containerApps/read'
        'Microsoft.App/containerApps/write'
        'Microsoft.App/containerApps/revisions/read'
        'Microsoft.App/containerApps/revisions/deactivate/action'
        'Microsoft.App/containerApps/revisions/activate/action'
      ]
      notActions: []
      dataActions: []
      notDataActions: []
    }]
  }
}

resource apiAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(api.id, deployer.id, rolloutRole.id)
  scope: api
  properties: { principalId: deployer.properties.principalId, principalType: 'ServicePrincipal', roleDefinitionId: rolloutRole.id }
}

resource webAccess 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(web.id, deployer.id, rolloutRole.id)
  scope: web
  properties: { principalId: deployer.properties.principalId, principalType: 'ServicePrincipal', roleDefinitionId: rolloutRole.id }
}

module registryPull './registry-pull.bicep' = {
  name: 'rollout-identity-image-pull'
  scope: resourceGroup(registryResourceGroup)
  params: { registryName: registryName, principalIds: [deployer.properties.principalId] }
}

output deploymentClientId string = deployer.properties.clientId
