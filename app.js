// app.js - محسن الصوت المتكامل مع تحميل الملفات
class AudioEnhancer {
    constructor() {
        this.audioContext = null;
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.stream = null;
        this.audioBlob = null;
        this.audioBuffer = null;
        this.analyser = null;
        this.isRecording = false;
        this.visualizer = null;
        this.currentSource = 'record'; // 'record' أو 'upload'
        this.uploadedFiles = [];
        this.currentFile = null;

        this.enhancementSettings = {
            noiseReduction: 70,
            tone: 0,
            clarity: 50,
            preset: 'voice'
        };

        this.initializeElements();
        this.setupEventListeners();
        this.setupVisualizer();
        this.setupFileHandling();
    }

    initializeElements() {
        // العناصر الرئيسية
        this.startBtn = document.getElementById('startBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.playBtn = document.getElementById('playBtn');
        this.processBtn = document.getElementById('processBtn');
        this.downloadBtn = document.getElementById('downloadBtn');
        this.clearBtn = document.getElementById('clearBtn');
        this.status = document.getElementById('status');
        this.audioPlayer = document.getElementById('audioPlayer');

        // عناصر مصدر الصوت
        this.sourceButtons = document.querySelectorAll('.source-btn');
        this.uploadArea = document.getElementById('uploadArea');
        this.fileInput = document.getElementById('fileInput');
        this.fileList = document.getElementById('fileList');

        // عناصر التحكم
        this.noiseReduction = document.getElementById('noiseReduction');
        this.toneControl = document.getElementById('toneControl');
        this.clarityControl = document.getElementById('clarity');
        this.presetButtons = document.querySelectorAll('.preset-btn');

        // عناصر القيم
        this.noiseValue = document.getElementById('noiseValue');
        this.toneValue = document.getElementById('toneValue');
        this.clarityValue = document.getElementById('clarityValue');
        this.qualityMetric = document.getElementById('qualityMetric');
        this.noiseMetric = document.getElementById('noiseMetric');
        this.durationMetric = document.getElementById('durationMetric');
    }

    setupEventListeners() {
        // أزرار التحكم الرئيسية
        this.startBtn.addEventListener('click', () => this.startRecording());
        this.stopBtn.addEventListener('click', () => this.stopRecording());
        this.playBtn.addEventListener('click', () => this.playAudio());
        this.processBtn.addEventListener('click', () => this.processAudio());
        this.downloadBtn.addEventListener('click', () => this.downloadAudio());
        this.clearBtn.addEventListener('click', () => this.clearAll());

        // أزرار مصدر الصوت
        this.sourceButtons.forEach(btn => {
            btn.addEventListener('click', (e) => this.switchSource(e.target.dataset.source));
        });

        // عناصر التحكم في الجودة
        this.noiseReduction.addEventListener('input', (e) => this.updateNoiseReduction(e.target.value));
        this.toneControl.addEventListener('input', (e) => this.updateTone(e.target.value));
        this.clarityControl.addEventListener('input', (e) => this.updateClarity(e.target.value));

        // أزرار النمط المسبق
        this.presetButtons.forEach(btn => {
            btn.addEventListener('click', (e) => this.applyPreset(e.target.dataset.preset));
        });
    }

    setupFileHandling() {
        // تحميل الملفات بالنقر
        this.uploadArea.addEventListener('click', () => {
            this.fileInput.click();
        });

        // تحميل الملفات بالسحب والإفلات
        this.uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.uploadArea.classList.add('highlight');
        });

        this.uploadArea.addEventListener('dragleave', () => {
            this.uploadArea.classList.remove('highlight');
        });

        this.uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            this.uploadArea.classList.remove('highlight');

            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.handleFileUpload(files[0]);
            }
        });

        // معالجة اختيار الملف
        this.fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                this.handleFileUpload(e.target.files[0]);
            }
        });
    }

    switchSource(source) {
        this.currentSource = source;

        // تحديث الأزرار النشطة
        this.sourceButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.source === source);
        });

        // إظهار/إخفاء العناصر المناسبة
        if (source === 'record') {
            this.uploadArea.classList.add('hidden');
            this.fileList.classList.add('hidden');
            this.startBtn.classList.remove('hidden');
            this.stopBtn.classList.remove('hidden');
            this.processBtn.classList.add('hidden');
            this.updateStatus('جاهز للتسجيل المباشر', 'status-idle');
        } else {
            this.uploadArea.classList.remove('hidden');
            this.updateFileList();
            this.startBtn.classList.add('hidden');
            this.stopBtn.classList.add('hidden');
            this.processBtn.classList.remove('hidden');
            this.updateStatus('اختر ملف صوتي لمعالجته', 'status-idle');
        }

        this.resetAudioControls();
    }

    handleFileUpload(file) {
        if (!file.type.startsWith('audio/')) {
            this.updateStatus('❌ هذا النوع من الملفات غير مدعوم', 'status-idle');
            return;
        }

        const fileId = Date.now().toString();
        this.uploadedFiles.push({
            id: fileId,
            file: file,
            name: file.name,
            size: this.formatFileSize(file.size),
            url: URL.createObjectURL(file)
        });

        this.updateFileList();
        this.updateStatus(`✅ تم تحميل الملف: ${file.name}`, 'status-ready');

        // تشغيل الملف المحمل تلقائياً
        this.loadUploadedFile(fileId);
    }

    updateFileList() {
        if (this.uploadedFiles.length === 0) {
            this.fileList.classList.add('hidden');
            return;
        }

        this.fileList.classList.remove('hidden');
        this.fileList.innerHTML = '';

        this.uploadedFiles.forEach(file => {
            const fileItem = document.createElement('div');
            fileItem.className = 'file-item';
            fileItem.innerHTML = `
                <div class="file-name">${file.name}</div>
                <div class="file-actions">
                    <button class="file-action-btn" onclick="audioEnhancer.loadUploadedFile('${file.id}')">
                        <i class="fas fa-play"></i>
                    </button>
                    <button class="file-action-btn" onclick="audioEnhancer.removeFile('${file.id}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `;
            this.fileList.appendChild(fileItem);
        });
    }

    loadUploadedFile(fileId) {
        const file = this.uploadedFiles.find(f => f.id === fileId);
        if (!file) return;

        this.currentFile = file;
        this.audioPlayer.src = file.url;
        this.playBtn.disabled = false;
        this.processBtn.disabled = false;

        this.updateStatus(`📁 جاهز للمعالجة: ${file.name}`, 'status-ready');

        // تحميل الملف لمعالجته
        this.loadAudioForProcessing(file.file);
    }

    removeFile(fileId) {
        this.uploadedFiles = this.uploadedFiles.filter(f => f.id !== fileId);
        this.updateFileList();

        if (this.currentFile && this.currentFile.id === fileId) {
            this.currentFile = null;
            this.resetAudioControls();
        }
    }

    async loadAudioForProcessing(file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

            // إعداد التصور البصري
            this.setupVisualizerForBuffer();

            // تحديث مدة المقطع
            this.updateDurationMetric(this.audioBuffer.duration);

        } catch (error) {
            console.error('Error loading audio file:', error);
            this.updateStatus('❌ خطأ في تحميل الملف الصوتي', 'status-idle');
        }
    }

    async processAudio() {
        if (!this.audioBuffer || !this.audioContext) {
            this.updateStatus('❌ لم يتم تحميل أي ملف صوتي', 'status-idle');
            return;
        }

        this.updateStatus('🔄 جاري معالجة الصوت...', 'status-processing');

        try {
            // إنشاء مصدر من الـ buffer
            const source = this.audioContext.createBufferSource();
            source.buffer = this.audioBuffer;

            // إنشاء وجهة للتسجيل
            const destination = this.audioContext.createMediaStreamDestination();

            // تطبيق التحسينات
            this.applyAudioEnhancements(source, destination);

            // تسجيل الصوت المعالج
            this.mediaRecorder = new MediaRecorder(destination.stream);
            this.audioChunks = [];

            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.audioChunks.push(event.data);
                }
            };

            this.mediaRecorder.onstop = () => {
                this.audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
                const audioUrl = URL.createObjectURL(this.audioBlob);
                this.audioPlayer.src = audioUrl;

                this.playBtn.disabled = false;
                this.downloadBtn.disabled = false;
                this.updateStatus('✅ تمت معالجة الصوت بنجاح!', 'status-ready');
            };

            // بدء المعالجة
            this.mediaRecorder.start();
            source.start(0);

            // إيقاف التسجيل بعد انتهاء المقطع
            setTimeout(() => {
                if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
                    this.mediaRecorder.stop();
                }
            }, this.audioBuffer.duration * 1000 + 1000);

        } catch (error) {
            console.error('Error processing audio:', error);
            this.updateStatus('❌ خطأ في معالجة الصوت', 'status-idle');
        }
    }

    async startRecording() {
        try {
            this.updateStatus('جاري التحضير للتسجيل...', 'status-idle');

            // الحصول على الصوت من الميكروفون
            this.stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    channelCount: 1,
                    sampleRate: 44100
                }
            });

            // إنشاء سياق الصوت
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();

            // إعداد سلسلة المعالجة
            const source = this.audioContext.createMediaStreamSource(this.stream);
            const destination = this.audioContext.createMediaStreamDestination();

            // تطبيق التحسينات
            this.applyAudioEnhancements(source, destination);

            // إعداد التسجيل
            this.mediaRecorder = new MediaRecorder(destination.stream, {
                mimeType: 'audio/webm;codecs=opus'
            });

            this.audioChunks = [];

            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.audioChunks.push(event.data);
                }
            };

            this.mediaRecorder.onstop = () => {
                this.audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
                const audioUrl = URL.createObjectURL(this.audioBlob);
                this.audioPlayer.src = audioUrl;

                this.playBtn.disabled = false;
                this.downloadBtn.disabled = false;
                this.updateStatus('✅ جاهز للتشغيل والتحميل!', 'status-ready');
                this.isRecording = false;

                // تحديث مدة المقطع للتسجيل
                if (this.audioBlob) {
                    const audio = new Audio();
                    audio.src = URL.createObjectURL(this.audioBlob);
                    audio.addEventListener('loadedmetadata', () => {
                        this.updateDurationMetric(audio.duration);
                    });
                }
            };

            // بدء التسجيل
            this.mediaRecorder.start(100);
            this.startBtn.disabled = true;
            this.stopBtn.disabled = false;
            this.isRecording = true;

            this.updateStatus('🔴 التسجيل جاري...', 'status-recording');
            this.startVisualizer();

        } catch (error) {
            this.updateStatus('❌ خطأ: ' + error.message, 'status-idle');
            console.error('Error starting recording:', error);
        }
    }

    stopRecording() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.stream.getTracks().forEach(track => track.stop());
            this.startBtn.disabled = false;
            this.stopBtn.disabled = true;
            this.isRecording = false;
            this.stopVisualizer();
        }
    }

    playAudio() {
        if (this.audioPlayer.src) {
            this.audioPlayer.play();
            this.updateStatus('▶️ تشغيل الصوت...', 'status-ready');
        }
    }

    downloadAudio() {
        if (this.audioBlob) {
            const url = URL.createObjectURL(this.audioBlob);
            const a = document.createElement('a');
            a.style.display = 'none';
            a.href = url;

            // إنشاء اسم ملف بتاريخ ووقت التسجيل
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const fileName = this.currentFile ?
                `محسن-${this.currentFile.name.split('.')[0]}-${timestamp}.webm` :
                `صوت-محسن-${timestamp}.webm`;

            a.download = fileName;

            document.body.appendChild(a);
            a.click();

            // التنظيف
            setTimeout(() => {
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }, 100);

            this.updateStatus('📥 جاري تحميل المقطع...', 'status-ready');
        }
    }

    clearAll() {
        // إيقاف التسجيل إذا كان جارياً
        if (this.isRecording) {
            this.stopRecording();
        }

        // إيقاف التشغيل
        this.audioPlayer.pause();
        this.audioPlayer.src = '';

        // إعادة تعيين المتغيرات
        this.audioChunks = [];
        this.audioBlob = null;
        this.audioBuffer = null;
        this.currentFile = null;

        // إيقاف التصور البصري
        this.stopVisualizer();

        // إعادة تعيين عناصر التحكم
        this.resetAudioControls();
        this.updateStatus('🗑️ تم مسح كل البيانات', 'status-idle');

        // تحديث القياسات
        this.durationMetric.textContent = '--';
        this.qualityMetric.textContent = '--';
        this.noiseMetric.textContent = '--';
    }

    resetAudioControls() {
        this.playBtn.disabled = true;
        this.downloadBtn.disabled = true;
        this.processBtn.disabled = this.currentSource === 'upload' && !this.currentFile;
    }

    applyAudioEnhancements(source, destination) {
        // تنظيف أي توصيلات سابقة
        if (source.numberOfOutputs > 0) {
            source.disconnect();
        }

        // 1. مرشح إزالة الترددات المنخفضة (Low-cut)
        const lowCut = this.audioContext.createBiquadFilter();
        lowCut.type = 'highpass';
        lowCut.frequency.value = 80 + (this.enhancementSettings.noiseReduction * 0.5);

        // 2. ضاغط ديناميكي
        const compressor = this.audioContext.createDynamicsCompressor();
        compressor.threshold.value = -24;
        compressor.knee.value = 10;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.250;

        // 3. الإكوالايزر المتقدم
        const eqLow = this.audioContext.createBiquadFilter();
        eqLow.type = 'lowshelf';
        eqLow.frequency.value = 200;
        eqLow.gain.value = this.enhancementSettings.tone > 0 ? this.enhancementSettings.tone * 0.5 : this.enhancementSettings.tone * 0.3;

        const eqMid = this.audioContext.createBiquadFilter();
        eqMid.type = 'peaking';
        eqMid.frequency.value = 1500;
        eqMid.gain.value = this.enhancementSettings.clarity / 20;
        eqMid.Q.value = 1;

        const eqHigh = this.audioContext.createBiquadFilter();
        eqHigh.type = 'highshelf';
        eqHigh.frequency.value = 4000;
        eqHigh.gain.value = this.enhancementSettings.tone > 0 ? this.enhancementSettings.tone * 0.8 : this.enhancementSettings.tone * 0.5;

        // 4. De-esser لتقليل الصفير
        const deesser = this.audioContext.createBiquadFilter();
        deesser.type = 'peaking';
        deesser.frequency.value = 6000;
        deesser.gain.value = -3 - (Math.abs(this.enhancementSettings.tone) * 0.2);
        deesser.Q.value = 2;

        // 5. Analyser للتصور البصري
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 256;
        this.analyser.smoothingTimeConstant = 0.8;

        // توصيل سلسلة المعالجة
        source.connect(lowCut);
        lowCut.connect(compressor);
        compressor.connect(eqLow);
        eqLow.connect(eqMid);
        eqMid.connect(eqHigh);
        eqHigh.connect(deesser);
        deesser.connect(this.analyser);
        this.analyser.connect(destination);

        return destination;
    }

    updateNoiseReduction(value) {
        this.enhancementSettings.noiseReduction = parseInt(value);
        this.noiseValue.textContent = value + '%';
        this.noiseMetric.textContent = value + '%';
        this.updateQualityMetrics();
    }

    updateTone(value) {
        this.enhancementSettings.tone = parseInt(value);
        const tones = ['عميق جداً', 'عميق', 'محايد', 'ناعم', 'ناعم جداً'];
        this.toneValue.textContent = tones[parseInt(value) + 2] || 'محايد';
        this.updateQualityMetrics();
    }

    updateClarity(value) {
        this.enhancementSettings.clarity = parseInt(value);
        this.clarityValue.textContent = value + '%';
        this.updateQualityMetrics();
    }

    applyPreset(preset) {
        // تحديث الأزرار النشطة
        this.presetButtons.forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.preset === preset) {
                btn.classList.add('active');
            }
        });

        this.enhancementSettings.preset = preset;

        switch (preset) {
            case 'voice':
                this.noiseReduction.value = 80;
                this.toneControl.value = 1;
                this.clarityControl.value = 70;
                break;
            case 'music':
                this.noiseReduction.value = 40;
                this.toneControl.value = 0;
                this.clarityControl.value = 60;
                break;
            case 'broadcast':
                this.noiseReduction.value = 90;
                this.toneControl.value = 2;
                this.clarityControl.value = 80;
                break;
            case 'custom':
                // الاحتفاظ بالإعدادات الحالية
                break;
        }

        // تحديث الواجهة
        this.updateNoiseReduction(this.noiseReduction.value);
        this.updateTone(this.toneControl.value);
        this.updateClarity(this.clarityControl.value);
    }

    updateStatus(message, className) {
        this.status.textContent = message;
        this.status.className = 'status-indicator ' + className;
    }

    updateQualityMetrics() {
        const quality = Math.min(100,
            40 +
            (this.enhancementSettings.noiseReduction * 0.3) +
            (Math.abs(this.enhancementSettings.tone) * 2) +
            (this.enhancementSettings.clarity * 0.4)
        );

        this.qualityMetric.textContent = Math.round(quality) + '%';
    }

    updateDurationMetric(duration) {
        const minutes = Math.floor(duration / 60);
        const seconds = Math.floor(duration % 60);
        this.durationMetric.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    setupVisualizer() {
        const canvas = document.getElementById('visualizer');
        this.visualizer = canvas.getContext('2d');
        canvas.width = canvas.offsetWidth;
        canvas.height = canvas.offsetHeight;
    }

    setupVisualizerForBuffer() {
        if (!this.audioBuffer) return;

        const canvas = document.getElementById('visualizer');
        const ctx = this.visualizer;
        const width = canvas.width;
        const height = canvas.height;

        // رسم شكل الموجة من الـ buffer
        const data = this.audioBuffer.getChannelData(0);
        const step = Math.ceil(data.length / width);

        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(0, 0, width, height);

        ctx.beginPath();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#4cc9f0';

        for (let i = 0; i < width; i++) {
            let min = 1.0;
            let max = -1.0;

            for (let j = 0; j < step; j++) {
                const datum = data[(i * step) + j];
                if (datum < min) min = datum;
                if (datum > max) max = datum;
            }

            const x = i;
            const y = ((1 + min) / 2) * height;
            const y2 = ((1 + max) / 2) * height;

            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        }

        ctx.stroke();
    }

    startVisualizer() {
        if (!this.analyser) return;

        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        const canvas = document.getElementById('visualizer');
        const ctx = this.visualizer;

        const draw = () => {
            if (!this.isRecording) return;

            requestAnimationFrame(draw);

            this.analyser.getByteFrequencyData(dataArray);

            ctx.fillStyle = '#1a1a2e';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            const barWidth = (canvas.width / bufferLength) * 2.5;
            let barHeight;
            let x = 0;

            // رسم الموجة
            ctx.beginPath();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#4cc9f0';

            const sliceWidth = canvas.width / bufferLength;
            let y = canvas.height / 2;

            for (let i = 0; i < bufferLength; i++) {
                const v = dataArray[i] / 128.0;
                const adjustedY = v * canvas.height / 2;

                if (i === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y + adjustedY);
                }

                x += sliceWidth;
            }

            ctx.lineTo(canvas.width, canvas.height / 2);
            ctx.stroke();

            // رسم الأشرطة
            for (let i = 0; i < bufferLength; i++) {
                barHeight = dataArray[i] / 2;

                const gradient = ctx.createLinearGradient(0, canvas.height - barHeight, 0, canvas.height);
                gradient.addColorStop(0, '#4361ee');
                gradient.addColorStop(1, '#4cc9f0');

                ctx.fillStyle = gradient;
                ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);

                x += barWidth + 1;
            }
        };

        draw();
    }

    stopVisualizer() {
        const canvas = document.getElementById('visualizer');
        const ctx = this.visualizer;
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
}

// تهيئة التطبيق عند تحميل الصفحة
let audioEnhancer;
document.addEventListener('DOMContentLoaded', () => {
    audioEnhancer = new AudioEnhancer();
    console.log('🎵 محسن الصوت جاهز للعمل!');
});

// إضافة تأثيرات للواجهة
document.addEventListener('DOMContentLoaded', () => {
    // تأثيرات دخول للعناصر
    const elements = document.querySelectorAll('.control-group, .action-buttons, .visualization');
    elements.forEach((el, index) => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(20px)';
        setTimeout(() => {
            el.style.transition = 'all 0.5s ease';
            el.style.opacity = '1';
            el.style.transform = 'translateY(0)';
        }, index * 100);
    });
});