import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, firstValueFrom } from 'rxjs';

import { PredictService, PredictionResponse } from './predict.service';

type SensorFieldKey = keyof typeof SAMPLE_PAYLOAD;

type SensorSection = {
  title: string;
  description: string;
  fields: ReadonlyArray<{
    key: SensorFieldKey;
    label: string;
  }>;
};

type StateVisual = {
  color: string;
  accent: string;
  shape: string;
  glyph: string;
};

type SamplePayload = Record<SensorFieldKey, number>;

type NamedSamplePayload = {
  label: string;
  payload: SamplePayload;
};

const SAMPLE_PAYLOAD = {
  heart_rate: 123.0,
  'hand temperature (°C)': 33.5,
  'hand acceleration X ±16g': 2.39384,
  'hand acceleration Y ±16g': 7.36614,
  'hand acceleration Z ±16g': 5.47782,
  'hand gyroscope X': -0.0742323,
  'hand gyroscope Y': -0.0145508,
  'hand gyroscope Z': -0.0672136,
  'hand magnetometer X': 4.71923,
  'hand magnetometer Y': -55.0109,
  'hand magnetometer Z': -15.7375,
  'chest temperature (°C)': 37.1875,
  'chest acceleration X ±16g': 0.197678,
  'chest acceleration Y ±16g': 9.79963,
  'chest acceleration Z ±16g': -1.76714,
  'chest gyroscope X': -0.0163339,
  'chest gyroscope Y': -0.0336018,
  'chest gyroscope Z': -0.0165844,
  'chest magnetometer X': -0.885381,
  'chest magnetometer Y': -39.3851,
  'chest magnetometer Z': 31.2728,
  'ankle temperature (°C)': 34.875,
  'ankle acceleration X ±16g': 9.87658,
  'ankle acceleration Y ±16g': -0.704361,
  'ankle acceleration Z ±16g': -0.527956,
  'ankle gyroscope X': -0.00863671,
  'ankle gyroscope Y': -0.0166367,
  'ankle gyroscope Z': 0.0104909,
  'ankle magnetometer X': -55.1404,
  'ankle magnetometer Y': -29.0358,
  'ankle magnetometer Z': 1.69777
} as const;

const SENSOR_SECTIONS: ReadonlyArray<SensorSection> = [
  {
    title: 'Core Vitals',
    description: 'Primary body readings that strongly influence the prediction.',
    fields: [
      { key: 'heart_rate', label: 'Heart Rate' },
      { key: 'hand temperature (°C)', label: 'Hand Temperature (°C)' },
      { key: 'chest temperature (°C)', label: 'Chest Temperature (°C)' },
      { key: 'ankle temperature (°C)', label: 'Ankle Temperature (°C)' }
    ]
  },
  {
    title: 'Hand Sensor',
    description: 'Acceleration, gyroscope, and magnetometer values from the hand device.',
    fields: [
      { key: 'hand acceleration X ±16g', label: 'Acceleration X' },
      { key: 'hand acceleration Y ±16g', label: 'Acceleration Y' },
      { key: 'hand acceleration Z ±16g', label: 'Acceleration Z' },
      { key: 'hand gyroscope X', label: 'Gyroscope X' },
      { key: 'hand gyroscope Y', label: 'Gyroscope Y' },
      { key: 'hand gyroscope Z', label: 'Gyroscope Z' },
      { key: 'hand magnetometer X', label: 'Magnetometer X' },
      { key: 'hand magnetometer Y', label: 'Magnetometer Y' },
      { key: 'hand magnetometer Z', label: 'Magnetometer Z' }
    ]
  },
  {
    title: 'Chest Sensor',
    description: 'Upper-body motion values captured by the chest sensor.',
    fields: [
      { key: 'chest acceleration X ±16g', label: 'Acceleration X' },
      { key: 'chest acceleration Y ±16g', label: 'Acceleration Y' },
      { key: 'chest acceleration Z ±16g', label: 'Acceleration Z' },
      { key: 'chest gyroscope X', label: 'Gyroscope X' },
      { key: 'chest gyroscope Y', label: 'Gyroscope Y' },
      { key: 'chest gyroscope Z', label: 'Gyroscope Z' },
      { key: 'chest magnetometer X', label: 'Magnetometer X' },
      { key: 'chest magnetometer Y', label: 'Magnetometer Y' },
      { key: 'chest magnetometer Z', label: 'Magnetometer Z' }
    ]
  },
  {
    title: 'Ankle Sensor',
    description: 'Lower-body movement readings used to identify locomotion states.',
    fields: [
      { key: 'ankle acceleration X ±16g', label: 'Acceleration X' },
      { key: 'ankle acceleration Y ±16g', label: 'Acceleration Y' },
      { key: 'ankle acceleration Z ±16g', label: 'Acceleration Z' },
      { key: 'ankle gyroscope X', label: 'Gyroscope X' },
      { key: 'ankle gyroscope Y', label: 'Gyroscope Y' },
      { key: 'ankle gyroscope Z', label: 'Gyroscope Z' },
      { key: 'ankle magnetometer X', label: 'Magnetometer X' },
      { key: 'ankle magnetometer Y', label: 'Magnetometer Y' },
      { key: 'ankle magnetometer Z', label: 'Magnetometer Z' }
    ]
  }
] as const;

const STATE_VISUALS: Record<string, StateVisual> = {
  lying: {
    color: '#3d6d7a',
    accent: '#d8f0f4',
    shape: 'ellipse(44% 28% at 50% 50%)',
    glyph: 'LY'
  },
  sitting: {
    color: '#8b5e34',
    accent: '#f5e1c8',
    shape: 'polygon(18% 10%, 82% 10%, 90% 50%, 82% 90%, 18% 90%, 10% 50%)',
    glyph: 'SI'
  },
  standing: {
    color: '#2f7d4f',
    accent: '#d9f3de',
    shape: 'polygon(50% 2%, 92% 24%, 92% 76%, 50% 98%, 8% 76%, 8% 24%)',
    glyph: 'ST'
  },
  ironing: {
    color: '#d96b27',
    accent: '#ffe1cf',
    shape: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
    glyph: 'IR'
  },
  'vacuum cleaning': {
    color: '#7d4db5',
    accent: '#ebddfb',
    shape: 'polygon(30% 2%, 70% 2%, 98% 30%, 98% 70%, 70% 98%, 30% 98%, 2% 70%, 2% 30%)',
    glyph: 'VC'
  },
  'ascending stairs': {
    color: '#d14f6f',
    accent: '#ffd9e3',
    shape: 'polygon(6% 84%, 6% 64%, 28% 64%, 28% 44%, 50% 44%, 50% 24%, 72% 24%, 72% 6%, 94% 6%, 94% 94%, 6% 94%)',
    glyph: 'AS'
  },
  'descending stairs': {
    color: '#4259c7',
    accent: '#d8defe',
    shape: 'polygon(6% 6%, 94% 6%, 94% 26%, 72% 26%, 72% 46%, 50% 46%, 50% 66%, 28% 66%, 28% 86%, 6% 86%)',
    glyph: 'DS'
  },
  walking: {
    color: '#0e8f81',
    accent: '#d2f6ef',
    shape: 'polygon(14% 54%, 36% 10%, 58% 30%, 78% 14%, 88% 46%, 64% 88%, 40% 70%, 18% 88%)',
    glyph: 'WK'
  },
  'Nordic walking': {
    color: '#0f5cb8',
    accent: '#d7e7fd',
    shape: 'polygon(50% 0%, 63% 34%, 100% 38%, 72% 60%, 82% 100%, 50% 76%, 18% 100%, 28% 60%, 0% 38%, 37% 34%)',
    glyph: 'NW'
  },
  cycling: {
    color: '#c77911',
    accent: '#ffe7c2',
    shape: 'circle(46% at 50% 50%)',
    glyph: 'CY'
  },
  running: {
    color: '#cf3f2d',
    accent: '#ffd8d2',
    shape: 'polygon(34% 0%, 82% 0%, 56% 38%, 90% 38%, 18% 100%, 42% 56%, 10% 56%)',
    glyph: 'RN'
  },
  'rope jumping': {
    color: '#944c98',
    accent: '#f5daf7',
    shape: 'polygon(25% 0%, 75% 0%, 75% 28%, 100% 28%, 100% 72%, 75% 72%, 75% 100%, 25% 100%, 25% 72%, 0% 72%, 0% 28%, 25% 28%)',
    glyph: 'RJ'
  }
};

const PAYLOADS_ASSET_PATH = '/payloads.txt';
const DEFAULT_EXTERNAL_SAMPLE_LABEL = 'Sample 1';

function buildControls(): Record<SensorFieldKey, FormControl<number | null>> {
  const keys = Object.keys(SAMPLE_PAYLOAD) as SensorFieldKey[];

  return Object.fromEntries(
    keys.map((key) => [key, new FormControl<number | null>(null, { validators: [Validators.required] })])
  ) as Record<SensorFieldKey, FormControl<number | null>>;
}

function normalizeState(state: string): string {
  return state.trim().toLowerCase();
}

function coerceSamplePayload(payload: Record<string, unknown>): SamplePayload {
  const keys = Object.keys(SAMPLE_PAYLOAD) as SensorFieldKey[];

  return keys.reduce(
    (normalizedPayload, key) => {
      const value = Number(payload[key]);

      if (Number.isNaN(value)) {
        throw new Error(`Sample payload is missing a numeric value for "${key}".`);
      }

      normalizedPayload[key] = value;
      return normalizedPayload;
    },
    {} as SamplePayload
  );
}

function parseSamplePayloads(source: string): ReadonlyArray<NamedSamplePayload> {
  const blocks = source.trim().split(/\n\s*===\s*/).filter((block) => block.trim().length > 0);

  return blocks.map((block, index) => {
    const trimmedBlock = block.trim();

    if (trimmedBlock.startsWith('{')) {
      return {
        label: DEFAULT_EXTERNAL_SAMPLE_LABEL,
        payload: coerceSamplePayload(JSON.parse(trimmedBlock) as Record<string, unknown>)
      };
    }

    const [labelLine, ...payloadLines] = trimmedBlock.split(/\r?\n/);
    const label = labelLine.replace(/\s*===\s*$/, '').trim() || `Sample ${index + 1}`;
    const payloadText = payloadLines.join('\n').trim();

    return {
      label,
      payload: coerceSamplePayload(JSON.parse(payloadText) as Record<string, unknown>)
    };
  });
}

@Component({
  selector: 'app-root',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  private readonly http = inject(HttpClient);
  private readonly predictService = inject(PredictService);
  private samplePayloadsPromise: Promise<ReadonlyArray<NamedSamplePayload>> | null = null;

  readonly sensorSections = SENSOR_SECTIONS;
  readonly states = Object.entries(STATE_VISUALS);
  readonly predictionForm = new FormGroup(buildControls());
  readonly loading = signal(false);
  readonly loadingSamples = signal(false);
  readonly errorMessage = signal('');
  readonly predictedState = signal('');
  readonly currentExternalSampleIndex = signal(-1);
  readonly currentExternalSampleLabel = signal('');
  readonly sampleStatus = computed(() => {
    const label = this.currentExternalSampleLabel();
    const sampleIndex = this.currentExternalSampleIndex();

    if (!label || sampleIndex < 0) {
      return '';
    }

    return `Loaded ${label} from payloads.txt (${sampleIndex + 1}/${this.sampleCount()})`;
  });
  readonly sampleCount = signal(0);
  readonly predictedVisual = computed<StateVisual | null>(() => {
    const state = normalizeState(this.predictedState());
    return STATE_VISUALS[state] ?? null;
  });

  loadSampleData(): void {
    this.predictionForm.patchValue(SAMPLE_PAYLOAD);
    this.predictionForm.markAsPristine();
    this.predictionForm.markAsUntouched();
    this.currentExternalSampleIndex.set(-1);
    this.currentExternalSampleLabel.set('');
    this.errorMessage.set('');
  }

  async loadMoreSamplePayloads(): Promise<void> {
    this.loadingSamples.set(true);
    this.errorMessage.set('');

    try {
      const payloads = await this.getSamplePayloads();

      if (payloads.length === 0) {
        this.errorMessage.set('No sample payloads were found in payloads.txt.');
        return;
      }

      const nextIndex = (this.currentExternalSampleIndex() + 1) % payloads.length;
      const nextSample = payloads[nextIndex];

      this.predictionForm.patchValue(nextSample.payload);
      this.predictionForm.markAsPristine();
      this.predictionForm.markAsUntouched();
      this.currentExternalSampleIndex.set(nextIndex);
      this.currentExternalSampleLabel.set(nextSample.label);
    } catch {
      this.errorMessage.set('Could not load sample payloads from payloads.txt.');
    } finally {
      this.loadingSamples.set(false);
    }
  }

  clearForm(): void {
    this.predictionForm.reset();
    this.predictedState.set('');
    this.currentExternalSampleIndex.set(-1);
    this.currentExternalSampleLabel.set('');
    this.errorMessage.set('');
  }

  submitPrediction(): void {
    if (this.predictionForm.invalid) {
      this.predictionForm.markAllAsTouched();
      this.errorMessage.set('Please fill in every sensor field before requesting a prediction.');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set('');
    this.predictedState.set('');

    this.predictService
      .predict(this.buildPayload())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => this.handlePrediction(response),
        error: (error: { error?: PredictionResponse; message?: string }) => {
          const backendMessage = error.error?.error ?? error.error?.Error;
          this.errorMessage.set(backendMessage ?? error.message ?? 'Prediction request failed.');
        }
      });
  }

  sampleValue(key: SensorFieldKey): number {
    return SAMPLE_PAYLOAD[key];
  }

  private buildPayload(): Record<SensorFieldKey, number> {
    const keys = Object.keys(SAMPLE_PAYLOAD) as SensorFieldKey[];

    return keys.reduce(
      (payload, key) => {
        payload[key] = Number(this.predictionForm.controls[key].value);
        return payload;
      },
      {} as Record<SensorFieldKey, number>
    );
  }

  private handlePrediction(response: PredictionResponse): void {
    const state = response.state ?? response['Result: '] ?? '';

    if (!state) {
      this.errorMessage.set('The backend responded without a predicted state.');
      return;
    }

    this.predictedState.set(state);
  }

  private getSamplePayloads(): Promise<ReadonlyArray<NamedSamplePayload>> {
    if (!this.samplePayloadsPromise) {
      this.samplePayloadsPromise = firstValueFrom(
        this.http.get(PAYLOADS_ASSET_PATH, { responseType: 'text' })
      )
        .then((payloadText) => {
          const payloads = parseSamplePayloads(payloadText);
          this.sampleCount.set(payloads.length);
          return payloads;
        })
        .catch((error) => {
          this.samplePayloadsPromise = null;
          this.sampleCount.set(0);
          throw error;
        });
    }

    return this.samplePayloadsPromise;
  }
}
