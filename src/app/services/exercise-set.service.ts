import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { from } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from '../core/services/auth.service';
import { LocalStore } from '../core/offline/local-store';
import type { ApiResponse } from '../models/api-response.model';
import type { ExerciseSet, CreateExerciseSetDto, UpdateExerciseSetDto, SetProgress } from '../models/exercise-set.model';

/** Like SessionService: a member's own sets are on the device, everything else on the API. */
@Injectable({ providedIn: 'root' })
export class ExerciseSetService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly store = inject(LocalStore);
  private readonly baseUrl = `${environment.apiUrl}/sets`;

  private local(userId?: number): boolean {
    const me = this.auth.me()?.id;
    return !this.auth.isAdmin() && !!me && (userId === undefined || userId === me);
  }

  getAll(params?: { userId?: number; wsessionId?: number; exerciseId?: number; order?: string; limit?: number; page?: number }) {
    if (this.local(params?.userId)) return from(this.store.sets(params));
    let httpParams = new HttpParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) httpParams = httpParams.set(k, String(v));
      });
    }
    return this.http.get<ApiResponse<ExerciseSet[]>>(`${this.baseUrl}/getAll`, { params: httpParams });
  }

  getById(id: number) {
    return this.http.get<ApiResponse<ExerciseSet>>(`${this.baseUrl}/getById/${id}`);
  }

  getProgress(params: { userId: number; exerciseId: number; step: number; specificDate: string }) {
    return this.http.get<ApiResponse<SetProgress>>(`${this.baseUrl}/progress`, { params });
  }

  create(dto: CreateExerciseSetDto) {
    if (this.local()) return from(this.store.createSet(dto));
    return this.http.post<ApiResponse<ExerciseSet>>(`${this.baseUrl}/create`, dto);
  }

  update(id: number, dto: UpdateExerciseSetDto) {
    if (this.local()) return from(this.store.updateSet(id, dto));
    return this.http.patch<ApiResponse<ExerciseSet>>(`${this.baseUrl}/update/${id}`, dto);
  }

  delete(id: number) {
    if (this.local()) return from(this.store.deleteSet(id));
    return this.http.delete<ApiResponse<void>>(`${this.baseUrl}/delete/${id}`);
  }
}
