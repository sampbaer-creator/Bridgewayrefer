targetScope = 'subscription'

// Subscription-wide Reader for the infrastructure watch identity (see revision-watch-identity.bicep).
param principalId string

var readerRole = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', 'acdd72a7-3385-48ef-bd42-f606fba81ae7')

resource read 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(subscription().id, principalId, readerRole)
  properties: { principalId: principalId, principalType: 'ServicePrincipal', roleDefinitionId: readerRole }
}
