import { SetMetadata } from '@nestjs/common';

export const FILE_ACCESS_ROUTE_PARAM = 'hyunam.files.fileAccessRouteParam';

/** FileObject ID를 담은 route param 이름. */
export const RequireFileAccess = (routeParam = 'id'): MethodDecorator & ClassDecorator =>
  SetMetadata(FILE_ACCESS_ROUTE_PARAM, routeParam);
