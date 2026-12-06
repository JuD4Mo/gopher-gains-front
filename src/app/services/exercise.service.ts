import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { from } from 'rxjs';
import { GuestMode } from '../core/offline/guest';
import { GuestStore } from '../core/offline/guest-store';
import { environment } from '../../environments/environment';
import type { ApiResponse } from '../models/api-response.model';
import type { Exercise, CreateExerciseDto, UpdateExerciseDto, OneRepMax } from '../models/exercise.model';

@Injectable({ providedIn: 'root' })
export class ExerciseService {
  private readonly http = inject(HttpClient);
  /** Without an account the catalog inside the app answers, and the 1RM comes from the device's sets. */
  private readonly guest = inject(GuestMode).active;
  private readonly store = inject(GuestStore);
  private readonly baseUrl = `${environment.apiUrl}/exercise`;

  getAll(params?: { name?: string; muscleGroup?: string; order?: string; limit?: number; page?: number }) {
    if (this.guest()) return from(this.store.exercises(params));
    let httpParams = new HttpParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) httpParams = httpParams.set(k, String(v));
      });
    }
    return this.http.get<ApiResponse<Exercise[]>>(`${this.baseUrl}/getAll`, { params: httpParams });
  }

  getById(id: number) {
    if (this.guest()) return from(this.store.exercise(id));
    return this.http.get<ApiResponse<Exercise>>(`${this.baseUrl}/getById/${id}`);
  }

  getOneRepMax(exerciseId: number, userId: number) {
    if (this.guest()) return from(this.store.oneRepMax(exerciseId));
    return this.http.get<ApiResponse<OneRepMax>>(`${this.baseUrl}/onerm/${exerciseId}`, { params: { userId } });
  }

  create(dto: CreateExerciseDto) {
    return this.http.post<ApiResponse<Exercise>>(`${this.baseUrl}/create`, dto);
  }

  update(id: number, dto: UpdateExerciseDto) {
    return this.http.patch<ApiResponse<Exercise>>(`${this.baseUrl}/update/${id}`, dto);
  }
}
