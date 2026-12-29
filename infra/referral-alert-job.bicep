// Deploy independently of the HTTP API. Use the same approved image digest and
// a Key Vault secret reference for the existing email provider credential.
param location string = resourceGroup().location
param jobName string = 'bridgeway-referral-alerts'
param environmentId string
param identityId string
param identityClientId string
param registryServer string
param apiImageDigest string
param cosmosEndpoint string
param cosmosDatabase string
param cosmosOperationsContainer string = 'business-operations'
param cosmosCardContainer string = 'card-directory'
param publicOrigin string
param liveBilling bool
param enableSchedule bool
param cronExpression string = '*/2 * * * *'
param entraClientId string
param entraClientSecretUri string
param mailTenantId string
param mailboxUser string
param mailFromAddress string = 'hello@bridgewayrefer.com'
// Enable only after validating the isolated walkthrough sender and inboxes.
param includeWalkthrough bool = false

resource job 'Microsoft.App/jobs@2025-01-01' = {
  name: jobName
  location: location
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${identityId}': {}
    }
  }
  properties: {
    environmentId: environmentId
    configuration: {
      triggerType: enableSchedule ? 'Schedule' : 'Manual'
      replicaTimeout: 270
      replicaRetryLimit: 0
      scheduleTriggerConfig: enableSchedule ? {
        cronExpression: cronExpression
        parallelism: 1
        replicaCompletionCount: 1
      } : null
      manualTriggerConfig: enableSchedule ? null : {
        parallelism: 1
        replicaCompletionCount: 1
      }
      registries: [
        { server: registryServer, identity: identityId }
      ]
      secrets: [
        { name: 'entra-client-secret', keyVaultUrl: entraClientSecretUri, identity: identityId }
      ]
    }
    template: {
      containers: [
        {
          name: 'referral-alerts'
          image: '${registryServer}/bridgeway-api@${apiImageDigest}'
          args: [
            '--deliver-referral-alerts'
          ]
          resources: { cpu: json('0.25'), memory: '0.5Gi' }
          env: [
            { name: 'AZURE_CLIENT_ID', value: identityClientId }
            { name: 'Cosmos__Endpoint', value: cosmosEndpoint }
            { name: 'Cosmos__Database', value: cosmosDatabase }
            { name: 'Cosmos__OperationsContainer', value: cosmosOperationsContainer }
            { name: 'Cosmos__CardContainer', value: cosmosCardContainer }
            { name: 'AlertDelivery__LiveBilling', value: string(liveBilling) }
            { name: 'AlertDelivery__IncludeWalkthrough', value: string(includeWalkthrough) }
            { name: 'Bridgewayrefer__PublicOrigin', value: publicOrigin }
            { name: 'Bridgewayrefer__AlertsEnabled', value: 'true' }
            { name: 'Bridgewayrefer__ClientId', value: entraClientId }
            { name: 'Bridgewayrefer__ClientSecret', secretRef: 'entra-client-secret' }
            { name: 'Bridgewayrefer__MailTenantId', value: mailTenantId }
            { name: 'Bridgewayrefer__MailboxUser', value: mailboxUser }
            { name: 'Bridgewayrefer__MailFromAddress', value: mailFromAddress }
          ]
        }
      ]
    }
  }
}
