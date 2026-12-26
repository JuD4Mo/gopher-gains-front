import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { from } from 'rxjs';
import { GuestMode } from '../core/offline/guest';
import { GuestStore } from '../core/offline/guest-store';
import { environment } from '../../environments/environment';
import type { ApiResponse, Muscle } from '../models/api-response.model';
import type { Exercise, CreateExerciseDto, UpdateExerciseDto, OneRepMax } from '../models/exercise.model';
import type { Side } from '../models/exercise-set.model';

@Injectable({ providedIn: 'root' })
export class ExerciseService {
  private readonly http = inject(HttpClient);
  /** Without an account the catalog inside the app answers, and the 1RM comes from the device's sets. */
  private readonly guest = inject(GuestMode).active;
  private readonly store = inject(GuestStore);
  private readonly baseUrl = `${environment.apiUrl}/exercise`;

  /** order: '0' newest first (the default), '1' oldest first, '2' by name. mine: only the person's own. */
  getAll(params?: { name?: string; muscleGroup?: string; order?: string; limit?: number; page?: number; mine?: boolean }) {
    if (this.guest()) return from(this.store.exercises(params));
    let httpParams = new HttpParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) httpParams = httpParams.set(k, String(v));
      });
    }
    return this.http.get<ApiResponse<Exercise[]>>(`${this.baseUrl}/getAll`, { params: httpParams });
  }

  /** original: in English whatever the app's language, to edit the catalog as it is stored. */
  getById(id: number, original = false) {
    if (this.guest()) return from(this.store.exercise(id));
    return this.http.get<ApiResponse<Exercise>>(`${this.baseUrl}/getById/${id}`, original ? { headers: { 'Accept-Language': 'en' } } : {});
  }

  /** side: only that side's sets, for an exercise logged by side. */
  getOneRepMax(exerciseId: number, userId: number, side?: Side) {
    if (this.guest()) return from(this.store.oneRepMax(exerciseId, side));
    return this.http.get<ApiResponse<OneRepMax>>(`${this.baseUrl}/onerm/${exerciseId}`, { params: side ? { userId, side } : { userId } });
  }

  /**
   * Whether the person logs the exercise by side. On a catalog exercise it is
   * their own choice, and null goes back to the catalog's; on their own
   * exercise it changes the exercise.
   */
  setUnilateral(id: number, value: boolean | null) {
    if (this.guest()) return from(this.store.setPreference(id, 'unilateral', value));
    const url = `${this.baseUrl}/unilateral/${id}`;
    return value === null ? this.http.delete<ApiResponse<Exercise>>(url) : this.http.put<ApiResponse<Exercise>>(url, { unilateral: value });
  }

  /** Whether the person logs the exercise in seconds. Theirs alone on a catalog exercise, like setUnilateral. */
  setTimed(id: number, value: boolean) {
    if (this.guest()) return from(this.store.setPreference(id, 'timed', value));
    return this.http.put<ApiResponse<Exercise>>(`${this.baseUrl}/timed/${id}`, { timed: value });
  }

  /** The muscle the exercise counts for. Theirs alone on a catalog exercise, like setUnilateral. */
  setMuscle(id: number, muscle: Muscle) {
    if (this.guest()) return from(this.store.setPreference(id, 'muscle', muscle));
    return this.http.put<ApiResponse<Exercise>>(`${this.baseUrl}/muscle/${id}`, { muscle });
  }

  /** An admin adds to the catalog; anyone else makes an exercise only they see. */
  create(dto: CreateExerciseDto) {
    if (this.guest()) return from(this.store.createExercise(dto));
    return this.http.post<ApiResponse<Exercise>>(`${this.baseUrl}/create`, dto);
  }

  update(id: number, dto: UpdateExerciseDto) {
    if (this.guest()) return from(this.store.updateExercise(id, dto));
    return this.http.patch<ApiResponse<Exercise>>(`${this.baseUrl}/update/${id}`, dto);
  }
}
