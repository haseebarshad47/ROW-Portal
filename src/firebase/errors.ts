export type SecurityRuleContext = {
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  requestResourceData?: any;
};

export class FirestorePermissionError extends Error {
  constructor(public context: SecurityRuleContext) {
    const { path, operation } = context;
    const requestData = JSON.stringify(context.requestResourceData, null, 2);

    super(
      `Firestore operation '${operation}' on path '${path}' failed.
Request data:
${requestData}`
    );
    this.name = 'FirestorePermissionError';
  }
}
