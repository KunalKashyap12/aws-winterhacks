export interface TableKeyAttribute {
  name: string;
  type: 'S' | 'N';
}

export interface TableDefinition {
  key: 'points' | 'shelters' | 'bundles' | 'events';
  defaultTableName: string;
  partitionKey: TableKeyAttribute;
  sortKey?: TableKeyAttribute;
  streamViewType?: 'NEW_AND_OLD_IMAGES';
  ttlAttribute?: string;
  globalSecondaryIndexes?: Array<{
    indexName: string;
    partitionKey: TableKeyAttribute;
    sortKey?: TableKeyAttribute;
  }>;
}

export const DB_TABLES: readonly TableDefinition[] = [
  {
    key: 'points',
    defaultTableName: 'blanket-run-points',
    partitionKey: { name: 'pointId', type: 'S' },
  },
  {
    key: 'shelters',
    defaultTableName: 'blanket-run-shelters',
    partitionKey: { name: 'shelterId', type: 'S' },
    streamViewType: 'NEW_AND_OLD_IMAGES',
  },
  {
    key: 'bundles',
    defaultTableName: 'blanket-run-bundles',
    partitionKey: { name: 'bundleId', type: 'S' },
    globalSecondaryIndexes: [
      {
        indexName: 'shelterId-index',
        partitionKey: { name: 'shelterId', type: 'S' },
        sortKey: { name: 'claimedAt', type: 'S' },
      },
    ],
  },
  {
    key: 'events',
    defaultTableName: 'blanket-run-events',
    partitionKey: { name: 'pk', type: 'S' },
    sortKey: { name: 'sk', type: 'S' },
    ttlAttribute: 'expiresAt',
  },
] as const;

export const BUNDLES_SHELTER_INDEX = 'shelterId-index';
