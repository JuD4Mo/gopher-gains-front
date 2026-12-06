import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { from } from 'rxjs';
import { GuestMode } from '../core/offline/guest';
import { GuestStore } from '../core/offline/guest-store';
import { environment } from '../../environments/environment';
import type { ApiResponse } from '../models/api-response.model';
import type { RoutineExercise, CreateRoutineExerciseDto, UpdateRoutineExerciseDto } from '../models/routine-exercise.model';

@Injectable({ providedIn: 'root' })
export class RoutineExerciseService {
  private readonly http = inject(HttpClient);
  /** Without an account the routines live on the device. */
  private readonly guest = inject(GuestMode).active;
  private readonly store = inject(GuestStore);
  private readonly baseUrl = `${environment.apiUrl}/routine-exercises`;

  addExercise(dto: CreateRoutineExerciseDto) {
    if (this.guest()) return from(this.store.addMove(dto));
    return this.http.post<ApiResponse<RoutineExercise>>(`${this.baseUrl}/add`, dto);
  }

  getByRoutine(routineId: number) {
    if (this.guest()) return from(this.store.moves(routineId));
    return this.http.get<ApiResponse<RoutineExercise[]>>(`${this.baseUrl}/byRoutine/${routineId}`);
  }

  updateStep(routineId: number, exerciseId: number, dto: UpdateRoutineExerciseDto) {
    if (this.guest()) return from(this.store.updateMove(routineId, exerciseId, dto));
    return this.http.patch<ApiResponse<RoutineExercise>>(`${this.baseUrl}/updateStep/${routineId}/${exerciseId}`, dto);
  }

  remove(routineId: number, exerciseId: number) {
    if (this.guest()) return from(this.store.removeMove(routineId, exerciseId));
    return this.http.delete<void>(`${this.baseUrl}/remove/${routineId}/${exerciseId}`);
  }
}
