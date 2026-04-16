import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as positionApi from '../api/positions';
import type { PaginationParams, CreatePositionInput, UpdatePositionInput } from '../types';

export const usePositions = (params?: PaginationParams & { departmentId?: string }) =>
  useQuery({ queryKey: ['positions', params], queryFn: () => positionApi.getPositions(params) });

export const usePosition = (id: string) =>
  useQuery({ queryKey: ['positions', id], queryFn: () => positionApi.getPosition(id), enabled: !!id });

export const useCreatePosition = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreatePositionInput) => positionApi.createPosition(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['positions'] }),
  });
};

export const useUpdatePosition = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdatePositionInput }) => positionApi.updatePosition(id, data),
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: ['positions'] });
      qc.invalidateQueries({ queryKey: ['positions', id] });
    },
  });
};

export const useDeletePosition = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => positionApi.deletePosition(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['positions'] }),
  });
};
