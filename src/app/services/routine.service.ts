import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { from } from 'rxjs';
import { GuestMode } from '../core/offline/guest';
import { GuestStore } from '../core/offline/guest-store';
import { environment } from '../../environments/environment';
import type { ApiResponse } from '../models/api-response.model';
import type { Routine, CreateRoutineDto, UpdateRoutineDto } from '../models/routine.model';

@Injectable({ providedIn: 'root' })
export class RoutineService {
  private readonly http = inject(HttpClient);
  /** Without an account the routines live on the device. */
  private readonly guest = inject(GuestMode).active;
  private readonly store = inject(GuestStore);
  private readonly baseUrl = `${environment.apiUrl}/routine`;

  getAll(params?: { name?: string; frequency?: number; type?: string; order?: string; limit?: number; page?: number }) {
    if (this.guest()) return from(this.store.routines(params));
    let httpParams = new HttpParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) httpParams = httpParams.set(k, String(v));
      });
    }
    return this.http.get<ApiResponse<Routine[]>>(`${this.baseUrl}/getAll`, { params: httpParams });
  }

  getById(id: number) {
    if (this.guest()) return from(this.store.routine(id));
    return this.http.get<ApiResponse<Routine>>(`${this.baseUrl}/getById/${id}`);
  }

  create(dto: CreateRoutineDto) {
    if (this.guest()) return from(this.store.createRoutine(dto));
    return this.http.post<ApiResponse<Routine>>(`${this.baseUrl}/create`, dto);
  }

  update(id: number, dto: UpdateRoutineDto) {
    if (this.guest()) return from(this.store.updateRoutine(id, dto));
    return this.http.patch<ApiResponse<Routine>>(`${this.baseUrl}/update/${id}`, dto);
  }

  /** Its exercises go too; sessions that followed it stay, without the routine. */
  delete(id: number) {
    if (this.guest()) return from(this.store.deleteRoutine(id));
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/delete/${id}`);
  }
}
