import { queryOptions } from '@tanstack/react-query';
import { getWorkspace } from './admin.functions';
export const workspaceOptions = (days=30) => queryOptions({queryKey:['workspace',days],queryFn:()=>getWorkspace({data:{days}}),staleTime:30_000});
export type Workspace = Awaited<ReturnType<typeof getWorkspace>>;
