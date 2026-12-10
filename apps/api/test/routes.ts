/** 앱에 등록된 모든 HTTP 엔드포인트와 권한 메타데이터 (컨트롤러 메타데이터에서 직접 수집) */
import { INestApplication, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { DiscoveryService, MetadataScanner, ModulesContainer, Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { IS_PUBLIC, ROLES } from '../src/common/auth.decorators';

export interface RouteInfo { method: string; path: string; isPublic: boolean; roles: UserRole[]; handler: string }

const join = (...parts: string[]) => '/' + parts.flatMap((p) => p.split('/')).filter(Boolean).join('/');

export function collectRoutes(app: INestApplication): RouteInfo[] {
  const discovery = new DiscoveryService(app.get(ModulesContainer, { strict: false }));
  const scanner = new MetadataScanner(), reflector = new Reflector();
  const out: RouteInfo[] = [];
  for (const wrapper of discovery.getControllers()) {
    const { instance, metatype } = wrapper;
    if (!instance || !metatype) continue;
    const ctrlPaths = ([] as string[]).concat(Reflect.getMetadata(PATH_METADATA, metatype) ?? '');
    const proto = Object.getPrototypeOf(instance);
    for (const name of scanner.getAllMethodNames(proto)) {
      const fn = proto[name];
      const methodPath = Reflect.getMetadata(PATH_METADATA, fn);
      const method = Reflect.getMetadata(METHOD_METADATA, fn);
      if (methodPath === undefined || method === undefined) continue;
      const targets = [fn, metatype];
      const isPublic = reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets) ?? false;
      const roles = reflector.getAllAndOverride<UserRole[]>(ROLES, targets) ?? [];
      for (const c of ctrlPaths) for (const m of ([] as string[]).concat(methodPath)) {
        out.push({ method: RequestMethod[method as number], path: join('api/v1', c, m), isPublic, roles, handler: `${metatype.name}.${name}` });
      }
    }
  }
  return out.sort((a, b) => (a.path + a.method).localeCompare(b.path + b.method));
}
/** 경로 매개변수를 존재하지 않는 값으로 채움 */
export const concrete = (path: string) => path.replace(/:(\w+)/g, (_, k) => (k === 'provider' ? 'KAKAO' : `zz-${k}`));
