import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export type PredictionResponse = {
  state?: string;
  'Result: '?: string;
  error?: string;
  Error?: string;
};

@Injectable({
  providedIn: 'root'
})
export class PredictService {
  private readonly http = inject(HttpClient);

  predict(payload: Record<string, number>): Observable<PredictionResponse> {
    return this.http.post<PredictionResponse>('/predict', payload);
  }
}
