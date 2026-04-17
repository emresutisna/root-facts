import { TRANSFORMERS_CONFIG, TONE_CONFIG } from '../utils/config.js';
import {
  createDelay,
  isWebGPUSupported,
  logError,
  updatePerformanceStats,
  logPerformance,
  createPerformanceResult,
  createModelProgressCallback,
  createPerformanceStats
} from '../utils/common.js';
import { pipeline, env } from '@huggingface/transformers';

env.allowLocalModels = false;
env.useBrowserCache = true;

export class RootFactsService {
  constructor(onProgress = null) {
    this.generator = null;
    this.isModelLoaded = false;
    this.isGenerating = false;
    this.config = TRANSFORMERS_CONFIG;
    this.currentBackend = null;
    this.currentTone = TONE_CONFIG.defaultTone;
    this.performanceStats = createPerformanceStats();
    this.onProgress = onProgress; // Callback untuk update progress download
  }

  // TODO [Basic] Muat model dan inisialisasi pipeline text2text-generation
  // TODO [Advance] Implementasikan strategi Backend Adaptive
  async loadModel() {
    try {
      const device = isWebGPUSupported() ? 'webgpu' : 'wasm';

      this.generator = await pipeline(
        'text2text-generation',
        this.config.modelName,
        {
          dtype: 'q4',
          device,
          progress_callback: createModelProgressCallback(this.onProgress),
        }
      );

      this.isModelLoaded = true;
      this.currentBackend = device;

      return {
        success: true,
        model: this.config.modelName,
        backend: this.currentBackend
      };

    } catch (error) {
      logError('Kesalahan memuat model Transformers.js', error);
      throw new Error(`Gagal memuat model generasi konten: ${error.message}`);
    }
  }

  // TODO [Advance] Konfigurasi tone fakta yang dihasilkan
  setTone(tone) {
    const availableTones = TONE_CONFIG.availableTones.map((t) => t.value);
    if (!availableTones.includes(tone)) {
      throw new Error(`Tone '${tone}' tidak valid. Pilih dari: ${availableTones.join(', ')}`);
    }
    this.currentTone = tone;
  }

  // TODO [Basic] Lakukan prediksi pada elemen gambar yang diberikan dan kembalikan hasilnya
  // TODO [Skilled] Konfigurasikan parameter generasi berdasarkan kebutuhan
  // TODO [Advance] Implemenasikan parameter tone untuk mengatur nada fakta yang dihasilkan
  async generateFacts(vegetableName) {
    if (!this.isModelLoaded || this.isGenerating) {
      throw new Error('Model belum siap atau sedang menghasilkan konten');
    }

    if (!vegetableName || typeof vegetableName !== 'string') {
      throw new Error('Nama sayuran yang valid diperlukan');
    }

    try {
      this.isGenerating = true;
      const startTime = performance.now();

      await createDelay(this.config.generationDelay);

      // Konfigurasi prompt berdasarkan tone
      let promptBase = `Write a simple fun fact about ${vegetableName}. Include one interesting nutritional or historical fact in 1-2 sentences.`;
      switch (this.currentTone) {
      case 'funny':
        promptBase = `Write a funny and humorous fun fact about ${vegetableName}. Make it entertaining with a light-hearted joke or pun. Include one interesting nutritional or historical fact in 1-2 sentences.`;
        break;
      case 'professional':
        promptBase = `Write a professional and informative fun fact about ${vegetableName}. Use formal language and focus on scientific or historical accuracy. Include one interesting nutritional or historical fact in 1-2 sentences.`;
        break;
      case 'casual':
        promptBase = `Write a casual and friendly fun fact about ${vegetableName}. Use everyday language like chatting with a friend. Include one interesting nutritional or historical fact in 1-2 sentences.`;
        break;
      case 'normal':
      default:
        // Gunakan prompt default
        break;
      }

      const result = await this.generator(promptBase, {
        max_new_tokens: this.config.maxTokens,
        temperature: this.config.temperature,
        do_sample: true,
        top_p: this.config.topP
      });

      const endTime = performance.now();
      const generationTime = endTime - startTime;

      updatePerformanceStats(this.performanceStats, generationTime);

      const generatedText = result[0].generated_text;

      logPerformance(this.currentBackend, generationTime, this.performanceStats.averageTime);

      return {
        funFact: generatedText.trim(),
        generated: true,
        source: 'Dihasilkan AI',
        performance: createPerformanceResult(
          generationTime,
          this.currentBackend,
          this.performanceStats.averageTime,
          this.performanceStats.operations
        )
      };

    } catch (error) {
      logError('Kesalahan menghasilkan konten fun fact sayuran', error);
      throw new Error(`Gagal menghasilkan informasi fun fact sayuran: ${error.message}`);
    } finally {
      this.isGenerating = false;
    }
  }

  // TODO [Basic] Periksa apakah model sudah dimuat dan siap digunakan
  isReady() {
    return this.isModelLoaded && !this.isGenerating;
  }
}
