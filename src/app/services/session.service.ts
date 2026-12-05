import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { from } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../core/services/auth.service';
import { LocalStore } from '../core/offline/local-store';
import type { ApiResponse } from '../models/api-response.model';
import type { WorkoutSession, CreateWorkoutSessionDto, UpdateWorkoutSessionDto } from '../models/session.model';

/**
 * A member's own sessions live on the device and sync in the background, so
 * they work without internet. An admin, and anyone asking for someone else's
 * sessions, goes to the API.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly store = inject(LocalStore);
  private readonly baseUrl = `${environment.apiUrl}/sessions`;

  private local(userId?: number): boolean {
    const me = this.auth.me()?.id;
    return !this.auth.isAdmin() && !!me && (userId === undefined || userId === me);
  }

  getAll(params?: { userId?: number; status?: string; order?: string; from?: string; to?: string; limit?: number; page?: number }) {
    if (this.local(params?.userId)) return from(this.store.sessions(params));
    let httpParams = new HttpParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) httpParams = httpParams.set(k, String(v));
      });
    }
    return this.http.get<ApiResponse<WorkoutSession[]>>(`${this.baseUrl}/getAll`, { params: httpParams });
  }

  getById(id: number) {
    if (this.local()) return from(this.store.sessionById(id));
    return this.http.get<ApiResponse<WorkoutSession>>(`${this.baseUrl}/getById/${id}`);
  }

  create(dto: CreateWorkoutSessionDto) {
    if (this.local(dto.userId)) return from(this.store.createSession(this.auth.me()!.id, dto));
    return this.http.post<ApiResponse<WorkoutSession>>(`${this.baseUrl}/create`, dto);
  }

  update(id: number, dto: UpdateWorkoutSessionDto) {
    if (this.local()) return from(this.store.updateSession(id, dto));
    return this.http.patch<ApiResponse<WorkoutSession>>(`${this.baseUrl}/update/${id}`, dto);
  }

  delete(id: number) {
    if (this.local()) return from(this.store.deleteSession(id));
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/delete/${id}`);
  }
}
