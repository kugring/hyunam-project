export {
  PermissionGrantConflictError,
  PermissionGrantForbiddenError,
  PermissionGrantInputError,
  PermissionGrantLifecycleError,
  PermissionGrantNotFoundError,
  PermissionGrantScopeUnavailableError,
} from './permission-grant.errors';
export {
  type GrantedPermission,
  type GrantPermissionInput,
  PermissionGrantLifecycleService,
  type RevokePermissionInput,
} from './permission-grant-lifecycle.service';
export { PermissionGrantQueryService } from './permission-grant-query.service';
export { PermissionGrantsDomainErrorRegistration } from './permission-grants-domain-errors';
