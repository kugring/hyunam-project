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
