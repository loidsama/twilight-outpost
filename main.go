package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math/rand"
	"net/http"
	"os"
	"runtime"
	"strings"
	"sync"
	"time"
)

const (
	defaultPort = ":8088"
	aiTimeout   = 20 * time.Second
)

// ==================== Multi-Provider Presets ====================

type ProviderPreset struct {
	ID             string   `json:"id"`
	Name           string   `json:"name"`
	Protocol       string   `json:"protocol"` // "gemini" | "openai" | "anthropic"
	DefaultBaseURL string   `json:"defaultBaseUrl"`
	DefaultModel   string   `json:"defaultModel"`
	Models         []string `json:"models"`
	RequiresKey    bool     `json:"requiresKey"`
}

var providerPresets = []ProviderPreset{
	{
		ID:             "gemini",
		Name:           "Google Gemini",
		Protocol:       "gemini",
		DefaultBaseURL: "https://generativelanguage.googleapis.com/v1beta",
		DefaultModel:   "gemini-2.5-flash",
		Models:         []string{"gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"},
		RequiresKey:    true,
	},
	{
		ID:             "openai",
		Name:           "OpenAI",
		Protocol:       "openai",
		DefaultBaseURL: "https://api.openai.com/v1",
		DefaultModel:   "gpt-4o-mini",
		Models:         []string{"gpt-4o-mini", "gpt-4o", "gpt-4.1-mini"},
		RequiresKey:    true,
	},
	{
		ID:             "deepseek",
		Name:           "DeepSeek",
		Protocol:       "openai",
		DefaultBaseURL: "https://api.deepseek.com/v1",
		DefaultModel:   "deepseek-chat",
		Models:         []string{"deepseek-chat", "deepseek-reasoner"},
		RequiresKey:    true,
	},
	{
		ID:             "anthropic",
		Name:           "Anthropic Claude",
		Protocol:       "anthropic",
		DefaultBaseURL: "https://api.anthropic.com/v1",
		DefaultModel:   "claude-sonnet-4-20250514",
		Models:         []string{"claude-sonnet-4-20250514", "claude-3-5-sonnet-latest", "claude-3-5-haiku-latest"},
		RequiresKey:    true,
	},
	{
		ID:             "qwen",
		Name:           "通义千问 Qwen (DashScope)",
		Protocol:       "openai",
		DefaultBaseURL: "https://dashscope.aliyuncs.com/compatible-mode/v1",
		DefaultModel:   "qwen-plus",
		Models:         []string{"qwen-plus", "qwen-turbo", "qwen-max"},
		RequiresKey:    true,
	},
	{
		ID:             "zhipu",
		Name:           "智谱 GLM",
		Protocol:       "openai",
		DefaultBaseURL: "https://open.bigmodel.cn/api/paas/v4",
		DefaultModel:   "glm-4-flash",
		Models:         []string{"glm-4-flash", "glm-4-plus", "glm-4-air"},
		RequiresKey:    true,
	},
	{
		ID:             "moonshot",
		Name:           "月之暗面 Kimi",
		Protocol:       "openai",
		DefaultBaseURL: "https://api.moonshot.cn/v1",
		DefaultModel:   "moonshot-v1-8k",
		Models:         []string{"moonshot-v1-8k", "kimi-k2-0711-preview"},
		RequiresKey:    true,
	},
	{
		ID:             "siliconflow",
		Name:           "硅基流动 SiliconFlow",
		Protocol:       "openai",
		DefaultBaseURL: "https://api.siliconflow.cn/v1",
		DefaultModel:   "deepseek-ai/DeepSeek-V3",
		Models:         []string{"deepseek-ai/DeepSeek-V3", "Qwen/Qwen2.5-72B-Instruct"},
		RequiresKey:    true,
	},
	{
		ID:             "custom",
		Name:           "自定义兼容接口 (OpenAI/Ollama/中转)",
		Protocol:       "openai",
		DefaultBaseURL: "http://localhost:11434/v1",
		DefaultModel:   "qwen2.5:7b",
		Models:         []string{"qwen2.5:7b", "llama3.1:8b"},
		RequiresKey:    false,
	},
}

func findProviderPreset(id string) (ProviderPreset, bool) {
	for _, p := range providerPresets {
		if p.ID == id {
			return p, true
		}
	}
	return ProviderPreset{}, false
}

// ==================== Zero-Residue Runtime API Config Store ====================

type APIConfigStatus struct {
	Configured bool   `json:"configured"`
	Provider   string `json:"provider"`
	Protocol   string `json:"protocol"`
	BaseURL    string `json:"baseUrl"`
	Model      string `json:"model"`
	MaskedKey  string `json:"maskedKey"`
}

type apiCallSnapshot struct {
	provider  string
	protocol  string
	baseURL   string
	model     string
	apiKey    []byte
	transport *http.Transport
}

type APIConfigStore struct {
	mu          sync.RWMutex
	configured  bool
	provider    string
	protocol    string
	baseURL     string
	model       string
	apiKeyBytes []byte
	transport   *http.Transport
}

func newCleanTransport() *http.Transport {
	return &http.Transport{
		DisableKeepAlives:     true, // 不保留长连接池，避免删除后残留连接状态
		ResponseHeaderTimeout: aiTimeout,
		IdleConnTimeout:       5 * time.Second,
	}
}

func newAPIConfigStore() *APIConfigStore {
	return &APIConfigStore{
		transport: newCleanTransport(),
	}
}

func wipeBytes(b []byte) {
	for i := range b {
		b[i] = 0
	}
}

func maskAPIKey(b []byte) string {
	n := len(b)
	if n == 0 {
		return ""
	}
	if n <= 8 {
		return "****"
	}
	return string(b[:3]) + "****" + string(b[n-4:])
}

func normalizeBaseURL(raw string) string {
	return strings.TrimRight(strings.TrimSpace(raw), "/")
}

func (s *APIConfigStore) Set(provider, protocol, baseURL, model, apiKey string) error {
	provider = strings.TrimSpace(provider)
	if provider == "" {
		provider = "custom"
	}

	preset, hasPreset := findProviderPreset(provider)

	protocol = strings.TrimSpace(strings.ToLower(protocol))
	if protocol == "" && hasPreset {
		protocol = preset.Protocol
	}
	if protocol != "gemini" && protocol != "openai" && protocol != "anthropic" {
		return fmt.Errorf("不支持的协议类型: %s", protocol)
	}

	baseURL = normalizeBaseURL(baseURL)
	if baseURL == "" && hasPreset {
		baseURL = preset.DefaultBaseURL
	}
	if baseURL == "" || (!strings.HasPrefix(baseURL, "http://") && !strings.HasPrefix(baseURL, "https://")) {
		return errors.New("API Base URL 必须以 http:// 或 https:// 开头")
	}

	model = strings.TrimSpace(model)
	if model == "" && hasPreset {
		model = preset.DefaultModel
	}
	if model == "" {
		return errors.New("模型名称不能为空")
	}

	trimmedKey := strings.TrimSpace(apiKey)
	if hasPreset && preset.RequiresKey && trimmedKey == "" {
		return fmt.Errorf("%s 需要填写 API Key", preset.Name)
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	// 覆盖前先清零旧密钥并关闭旧连接
	wipeBytes(s.apiKeyBytes)
	s.apiKeyBytes = nil
	if s.transport != nil {
		s.transport.CloseIdleConnections()
	}

	if trimmedKey != "" {
		s.apiKeyBytes = []byte(trimmedKey)
	}
	s.provider = provider
	s.protocol = protocol
	s.baseURL = baseURL
	s.model = model
	s.configured = true
	s.transport = newCleanTransport()

	return nil
}

// Clear 彻底清除内存中的 API 配置、覆写密钥字节、关闭空闲连接并触发 GC，确保后台零残留
func (s *APIConfigStore) Clear() {
	s.mu.Lock()
	wipeBytes(s.apiKeyBytes)
	s.apiKeyBytes = nil
	s.provider = ""
	s.protocol = ""
	s.baseURL = ""
	s.model = ""
	s.configured = false
	if s.transport != nil {
		s.transport.CloseIdleConnections()
	}
	s.transport = newCleanTransport()
	s.mu.Unlock()

	// 主动触发垃圾回收，清理临时缓冲区
	runtime.GC()
}

func (s *APIConfigStore) Status() APIConfigStatus {
	s.mu.RLock()
	defer s.mu.RUnlock()

	return APIConfigStatus{
		Configured: s.configured,
		Provider:   s.provider,
		Protocol:   s.protocol,
		BaseURL:    s.baseURL,
		Model:      s.model,
		MaskedKey:  maskAPIKey(s.apiKeyBytes),
	}
}

func (s *APIConfigStore) Snapshot() (apiCallSnapshot, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	if !s.configured {
		return apiCallSnapshot{}, false
	}

	keyCopy := make([]byte, len(s.apiKeyBytes))
	copy(keyCopy, s.apiKeyBytes)

	return apiCallSnapshot{
		provider:  s.provider,
		protocol:  s.protocol,
		baseURL:   s.baseURL,
		model:     s.model,
		apiKey:    keyCopy,
		transport: s.transport,
	}, true
}

var apiStore = newAPIConfigStore()

// ==================== Server Entrypoint ====================

func main() {
	rand.Seed(time.Now().UnixNano())

	port := os.Getenv("PORT")
	if port == "" {
		port = defaultPort
	} else if !strings.HasPrefix(port, ":") {
		port = ":" + port
	}

	fs := http.FileServer(http.Dir("static"))
	http.Handle("/", fs)

	http.HandleFunc("/api/providers", apiMiddleware(handleProviders))
	http.HandleFunc("/api/config", apiMiddleware(handleConfig))
	http.HandleFunc("/api/config/test", apiMiddleware(handleConfigTest))
	http.HandleFunc("/api/generate-mission", apiMiddleware(handleGenerateMission))
	http.HandleFunc("/api/generate-map", apiMiddleware(handleGenerateMap))

	fmt.Printf("🏰 暮光哨站服务器启动 → http://localhost%s\n", port)
	fmt.Println("🔐 安全模式：API Key 仅在前端配置并存于运行时内存，支持一键彻底清除")
	log.Fatal(http.ListenAndServe(port, nil))
}

func apiMiddleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		// 严禁浏览器与代理缓存 API 响应与配置
		w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
		w.Header().Set("Pragma", "no-cache")
		w.Header().Set("Expires", "0")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusOK)
			return
		}
		next(w, r)
	}
}

func writeJSON(w http.ResponseWriter, status int, payload interface{}) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

// ==================== API Configuration Handlers ====================

func handleProviders(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]interface{}{"ok": false, "error": "Method not allowed"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"ok":        true,
		"providers": providerPresets,
	})
}

type configPayload struct {
	Provider string `json:"provider"`
	Protocol string `json:"protocol"`
	BaseURL  string `json:"baseUrl"`
	Model    string `json:"model"`
	APIKey   string `json:"apiKey"`
	UseSaved bool   `json:"useSaved"`
}

func handleConfig(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		writeJSON(w, http.StatusOK, apiStore.Status())

	case http.MethodPost:
		var req configPayload
		if err := json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(&req); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]interface{}{
				"ok":    false,
				"error": "请求格式错误",
			})
			return
		}

		if err := apiStore.Set(req.Provider, req.Protocol, req.BaseURL, req.Model, req.APIKey); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]interface{}{
				"ok":    false,
				"error": err.Error(),
			})
			return
		}

		status := apiStore.Status()
		log.Printf("AI API 已更新: provider=%s protocol=%s model=%s", status.Provider, status.Protocol, status.Model)
		writeJSON(w, http.StatusOK, map[string]interface{}{
			"ok":     true,
			"status": status,
		})

	case http.MethodDelete:
		apiStore.Clear()
		status := apiStore.Status()
		log.Println("AI API 配置与后台缓存已彻底清除")
		writeJSON(w, http.StatusOK, map[string]interface{}{
			"ok":      true,
			"cleared": true,
			"status":  status,
		})

	default:
		writeJSON(w, http.StatusMethodNotAllowed, map[string]interface{}{"ok": false, "error": "Method not allowed"})
	}
}

func handleConfigTest(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]interface{}{"ok": false, "error": "Method not allowed"})
		return
	}

	var req configPayload
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]interface{}{"ok": false, "error": "请求格式错误"})
		return
	}

	var snap apiCallSnapshot
	if req.UseSaved && strings.TrimSpace(req.APIKey) == "" {
		saved, ok := apiStore.Snapshot()
		if !ok {
			writeJSON(w, http.StatusBadRequest, map[string]interface{}{"ok": false, "error": "尚未配置 API"})
			return
		}
		snap = saved
	} else {
		provider := strings.TrimSpace(req.Provider)
		if provider == "" {
			provider = "custom"
		}
		preset, hasPreset := findProviderPreset(provider)

		protocol := strings.TrimSpace(strings.ToLower(req.Protocol))
		if protocol == "" && hasPreset {
			protocol = preset.Protocol
		}
		if protocol != "gemini" && protocol != "openai" && protocol != "anthropic" {
			writeJSON(w, http.StatusBadRequest, map[string]interface{}{"ok": false, "error": "不支持的协议类型"})
			return
		}

		baseURL := normalizeBaseURL(req.BaseURL)
		if baseURL == "" && hasPreset {
			baseURL = preset.DefaultBaseURL
		}
		if baseURL == "" || (!strings.HasPrefix(baseURL, "http://") && !strings.HasPrefix(baseURL, "https://")) {
			writeJSON(w, http.StatusBadRequest, map[string]interface{}{"ok": false, "error": "Base URL 格式不正确"})
			return
		}

		model := strings.TrimSpace(req.Model)
		if model == "" && hasPreset {
			model = preset.DefaultModel
		}
		if model == "" {
			writeJSON(w, http.StatusBadRequest, map[string]interface{}{"ok": false, "error": "请填写模型名称"})
			return
		}

		trimmedKey := strings.TrimSpace(req.APIKey)
		if hasPreset && preset.RequiresKey && trimmedKey == "" {
			writeJSON(w, http.StatusBadRequest, map[string]interface{}{"ok": false, "error": fmt.Sprintf("%s 需要填写 API Key", preset.Name)})
			return
		}

		snap = apiCallSnapshot{
			provider:  provider,
			protocol:  protocol,
			baseURL:   baseURL,
			model:     model,
			apiKey:    []byte(trimmedKey),
			transport: newCleanTransport(),
		}
		defer snap.transport.CloseIdleConnections()
	}

	start := time.Now()
	text, err := callLLM(snap, `请仅返回一个合法JSON对象，不要有其他任何文字：{"status":"ok"}`, 0.1)
	latencyMs := time.Since(start).Milliseconds()

	if err != nil {
		writeJSON(w, http.StatusOK, map[string]interface{}{
			"ok":        false,
			"latencyMs": latencyMs,
			"error":     err.Error(),
		})
		return
	}

	writeJSON(w, http.StatusOK, map[string]interface{}{
		"ok":        true,
		"latencyMs": latencyMs,
		"message":   fmt.Sprintf("连接成功 (%dms)", latencyMs),
		"preview":   text[:minInt(len(text), 80)],
	})
}

// ==================== Unified Multi-Provider LLM Caller ====================

type geminiRequest struct {
	Contents         []geminiContent `json:"contents"`
	GenerationConfig geminiGenConfig `json:"generationConfig"`
}

type geminiContent struct {
	Parts []geminiPart `json:"parts"`
}

type geminiPart struct {
	Text string `json:"text"`
}

type geminiGenConfig struct {
	ResponseMimeType string  `json:"responseMimeType"`
	Temperature      float64 `json:"temperature"`
}

type geminiResponse struct {
	Candidates []struct {
		Content struct {
			Parts []struct {
				Text string `json:"text"`
			} `json:"parts"`
		} `json:"content"`
	} `json:"candidates"`
}

type openAIRequest struct {
	Model       string          `json:"model"`
	Temperature float64         `json:"temperature"`
	Messages    []openAIMessage `json:"messages"`
}

type openAIMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type openAIResponse struct {
	Choices []struct {
		Message struct {
			Content string `json:"content"`
		} `json:"message"`
	} `json:"choices"`
}

type anthropicRequest struct {
	Model       string             `json:"model"`
	MaxTokens   int                `json:"max_tokens"`
	Temperature float64            `json:"temperature"`
	System      string             `json:"system"`
	Messages    []anthropicMessage `json:"messages"`
}

type anthropicMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type anthropicResponse struct {
	Content []struct {
		Type string `json:"type"`
		Text string `json:"text"`
	} `json:"content"`
}

func callLLM(snap apiCallSnapshot, prompt string, temperature float64) (string, error) {
	// 请求结束后立即覆写临时密钥缓冲区
	defer wipeBytes(snap.apiKey)

	client := &http.Client{
		Timeout:   aiTimeout,
		Transport: snap.transport,
	}

	switch snap.protocol {
	case "gemini":
		return callGemini(client, snap, prompt, temperature)
	case "anthropic":
		return callAnthropic(client, snap, prompt, temperature)
	default:
		return callOpenAICompatible(client, snap, prompt, temperature)
	}
}

func callGemini(client *http.Client, snap apiCallSnapshot, prompt string, temperature float64) (string, error) {
	reqBody := geminiRequest{
		Contents: []geminiContent{
			{Parts: []geminiPart{{Text: prompt}}},
		},
		GenerationConfig: geminiGenConfig{
			ResponseMimeType: "application/json",
			Temperature:      temperature,
		},
	}

	bodyBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", fmt.Errorf("构造请求失败: %w", err)
	}

	endpoint := fmt.Sprintf("%s/models/%s:generateContent", snap.baseURL, snap.model)
	httpReq, err := http.NewRequest(http.MethodPost, endpoint, bytes.NewReader(bodyBytes))
	if err != nil {
		return "", fmt.Errorf("创建请求失败: %w", err)
	}
	httpReq.Header.Set("Content-Type", "application/json")
	if len(snap.apiKey) > 0 {
		// 使用请求头传递 Key，避免在 URL 日志中泄露密钥
		httpReq.Header.Set("x-goog-api-key", string(snap.apiKey))
	}

	resp, err := client.Do(httpReq)
	if err != nil {
		return "", fmt.Errorf("请求 Gemini 接口失败: %w", err)
	}
	defer resp.Body.Close()

	respBytes, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if err != nil {
		return "", fmt.Errorf("读取响应失败: %w", err)
	}
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("Gemini 返回状态 %d: %s", resp.StatusCode, sanitizeErrorSnippet(respBytes))
	}

	var parsed geminiResponse
	if err := json.Unmarshal(respBytes, &parsed); err != nil {
		return "", fmt.Errorf("解析 Gemini 响应失败: %w", err)
	}
	if len(parsed.Candidates) == 0 || len(parsed.Candidates[0].Content.Parts) == 0 {
		return "", errors.New("Gemini 返回内容为空")
	}
	return parsed.Candidates[0].Content.Parts[0].Text, nil
}

func callOpenAICompatible(client *http.Client, snap apiCallSnapshot, prompt string, temperature float64) (string, error) {
	reqBody := openAIRequest{
		Model:       snap.model,
		Temperature: temperature,
		Messages: []openAIMessage{
			{
				Role:    "system",
				Content: "你是《暮光哨站》的严格JSON生成器。请仅输出合法的JSON对象，不要添加Markdown代码块标记或额外解释文字。",
			},
			{
				Role:    "user",
				Content: prompt,
			},
		},
	}

	bodyBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", fmt.Errorf("构造请求失败: %w", err)
	}

	endpoint := fmt.Sprintf("%s/chat/completions", snap.baseURL)
	httpReq, err := http.NewRequest(http.MethodPost, endpoint, bytes.NewReader(bodyBytes))
	if err != nil {
		return "", fmt.Errorf("创建请求失败: %w", err)
	}
	httpReq.Header.Set("Content-Type", "application/json")
	if len(snap.apiKey) > 0 {
		httpReq.Header.Set("Authorization", "Bearer "+string(snap.apiKey))
	}

	resp, err := client.Do(httpReq)
	if err != nil {
		return "", fmt.Errorf("请求接口失败: %w", err)
	}
	defer resp.Body.Close()

	respBytes, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if err != nil {
		return "", fmt.Errorf("读取响应失败: %w", err)
	}
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("API 返回状态 %d: %s", resp.StatusCode, sanitizeErrorSnippet(respBytes))
	}

	var parsed openAIResponse
	if err := json.Unmarshal(respBytes, &parsed); err != nil {
		return "", fmt.Errorf("解析 API 响应失败: %w", err)
	}
	if len(parsed.Choices) == 0 || strings.TrimSpace(parsed.Choices[0].Message.Content) == "" {
		return "", errors.New("API 返回内容为空")
	}
	return parsed.Choices[0].Message.Content, nil
}

func callAnthropic(client *http.Client, snap apiCallSnapshot, prompt string, temperature float64) (string, error) {
	reqBody := anthropicRequest{
		Model:       snap.model,
		MaxTokens:   4096,
		Temperature: temperature,
		System:      "你是《暮光哨站》的严格JSON生成器。请仅输出合法的JSON对象，不要添加Markdown代码块标记或额外解释文字。",
		Messages: []anthropicMessage{
			{
				Role:    "user",
				Content: prompt,
			},
		},
	}

	bodyBytes, err := json.Marshal(reqBody)
	if err != nil {
		return "", fmt.Errorf("构造请求失败: %w", err)
	}

	endpoint := fmt.Sprintf("%s/messages", snap.baseURL)
	httpReq, err := http.NewRequest(http.MethodPost, endpoint, bytes.NewReader(bodyBytes))
	if err != nil {
		return "", fmt.Errorf("创建请求失败: %w", err)
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("anthropic-version", "2023-06-01")
	if len(snap.apiKey) > 0 {
		httpReq.Header.Set("x-api-key", string(snap.apiKey))
	}

	resp, err := client.Do(httpReq)
	if err != nil {
		return "", fmt.Errorf("请求 Anthropic 接口失败: %w", err)
	}
	defer resp.Body.Close()

	respBytes, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if err != nil {
		return "", fmt.Errorf("读取响应失败: %w", err)
	}
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("Anthropic 返回状态 %d: %s", resp.StatusCode, sanitizeErrorSnippet(respBytes))
	}

	var parsed anthropicResponse
	if err := json.Unmarshal(respBytes, &parsed); err != nil {
		return "", fmt.Errorf("解析 Anthropic 响应失败: %w", err)
	}
	for _, block := range parsed.Content {
		if block.Type == "text" && strings.TrimSpace(block.Text) != "" {
			return block.Text, nil
		}
	}
	return "", errors.New("Anthropic 返回内容为空")
}

func sanitizeErrorSnippet(b []byte) string {
	s := strings.TrimSpace(string(b))
	if len(s) > 180 {
		s = s[:180] + "..."
	}
	return s
}

// extractJSON 从模型返回文本中提取核心 JSON 对象（兼容思维链标签与 Markdown 代码块）
func extractJSON(raw string) string {
	text := strings.TrimSpace(raw)
	if idx := strings.LastIndex(text, "</think>"); idx != -1 {
		text = strings.TrimSpace(text[idx+len("</think>"):])
	}
	text = strings.TrimPrefix(text, "```json")
	text = strings.TrimPrefix(text, "```JSON")
	text = strings.TrimPrefix(text, "```")
	text = strings.TrimSuffix(text, "```")
	text = strings.TrimSpace(text)

	start := strings.Index(text, "{")
	end := strings.LastIndex(text, "}")
	if start != -1 && end != -1 && end > start {
		return text[start : end+1]
	}
	return text
}

func minInt(a, b int) int {
	if a < b {
		return a
	}
	return b
}

// ==================== AI Director Endpoints ====================

func handleGenerateMission(w http.ResponseWriter, r *http.Request) {
	snap, ok := apiStore.Snapshot()
	if !ok {
		mission := generateFallbackMission()
		mission["_source"] = "local"
		writeJSON(w, http.StatusOK, mission)
		return
	}

	mission, err := generateMissionFromAI(snap)
	if err != nil {
		log.Printf("AI 任务生成失败（已降级本地）: provider=%s err=%v", snap.provider, err)
		mission = generateFallbackMission()
		mission["_source"] = "local_fallback"
		writeJSON(w, http.StatusOK, mission)
		return
	}

	mission["_source"] = "ai"
	mission["_provider"] = snap.provider
	mission["_model"] = snap.model
	writeJSON(w, http.StatusOK, mission)
}

func generateMissionFromAI(snap apiCallSnapshot) (map[string]interface{}, error) {
	prompt := `你是《暮光哨站》塔防肉鸽游戏的AI关卡导演。请为本局生成一份任务档案。

游戏规则：
- 420秒（7分钟）一局，6波普通波 + 1波Boss
- 玩家从8张卡中选6张出战
- 每波：战斗40秒 + 间歇10秒
- 敌人类型：群潮(swarm)、疾跑(runner)、重甲(armored)、飞行(flying)、护盾(shield)、潜行(stealth)
- Boss类型：护盾型(shield_boss)、召唤型(summon_boss)、冲刺型(dash_boss)

请严格返回以下JSON格式（不要有其他内容）：
{
  "enemyBias": "rush或armor或swarm或stealth或air之一",
  "subBias": "次要偏向，与主偏向不同",
  "bossType": "shield_boss或summon_boss或dash_boss之一",
  "style": "ordered或aggressive或trickster之一",
  "difficulty": 1到3的整数,
  "affixes": [
    {"name": "词缀名称", "desc": "简短描述效果", "type": "enemy_hp_mult或enemy_speed_mult或dp_rate_mult", "value": 1.0到1.15之间的数}
  ],
  "waves": [
    {
      "enemies": [
        {"type": "swarm/runner/armored/flying/shield/stealth", "count": 数量, "path": 0或1, "delay": 延迟秒数, "elite": false}
      ]
    }
  ],
  "bossWave": {
    "escorts": [
      {"type": "敌人类型", "count": 数量}
    ]
  },
  "events": [
    {
      "name": "事件名称",
      "timing": "after_wave_2或after_wave_4",
      "optionA": {"name": "选项A名称", "desc": "效果描述", "effects": [{"type": "atk_mult或dp_rate_mult或enemy_speed_mult或core_hp或deploy_limit", "value": 数值}]},
      "optionB": {"name": "选项B名称", "desc": "效果描述", "effects": [{"type": "同上", "value": 数值}]}
    }
  ],
  "flavorText": "本局开场氛围文案（一两句话，中文）",
  "bossHint": "Boss提示（简短中文）",
  "endingText": "本局结束氛围文案（一句话，中文）"
}

要求：
1. waves数组必须有6个元素（6波）
2. events数组必须有2个元素
3. 波次难度递进：前2波简单，3-4波中等，5-6波较难
4. 每波的enemies按path 0和path 1分配（双路地图）
5. 敌人数量合理：群潮8-15只，疾跑5-8只，重甲2-4只，飞行4-6只
6. affixes数组1-2个词缀
7. Boss波的escorts不要太多（3-6只小怪）`

	text, err := callLLM(snap, prompt, 0.9)
	if err != nil {
		return nil, err
	}

	cleaned := extractJSON(text)
	var mission map[string]interface{}
	if err := json.Unmarshal([]byte(cleaned), &mission); err != nil {
		return nil, fmt.Errorf("parse mission JSON: %w (raw: %s)", err, cleaned[:minInt(len(cleaned), 160)])
	}

	return mission, nil
}

func handleGenerateMap(w http.ResponseWriter, r *http.Request) {
	snap, ok := apiStore.Snapshot()
	if !ok {
		writeJSON(w, http.StatusOK, map[string]interface{}{
			"_source":     "local",
			"_configured": false,
		})
		return
	}

	mapData, err := generateMapFromAI(snap)
	if err != nil {
		log.Printf("AI 地图生成失败（已降级本地）: provider=%s err=%v", snap.provider, err)
		writeJSON(w, http.StatusOK, map[string]interface{}{
			"_source": "local_fallback",
			"_error":  err.Error(),
		})
		return
	}

	mapData["_source"] = "ai"
	mapData["_provider"] = snap.provider
	writeJSON(w, http.StatusOK, mapData)
}

func generateMapFromAI(snap apiCallSnapshot) (map[string]interface{}, error) {
	prompt := `你是《暮光哨站》塔防游戏的地图设计师。请生成一个新的战场地图。

地图规则：
- 网格大小: width 14-18, height 9-12
- 有1-3个刷怪点(spawns)在左侧，1个核心(core)在右侧
- 路径(paths)从每个刷怪点连到核心，由连续的网格坐标组成
- 部署格(slots)在路径旁边，类型为 ground/high/device
- 需要10-14个部署格

请严格返回以下JSON格式（不要有其他内容）：
{
  "name": "地图中文名（2-4字）",
  "width": 16,
  "height": 10,
  "core": {"x": 14, "y": 5},
  "spawns": [{"x": 1, "y": 2, "pathIdx": 0}, {"x": 1, "y": 7, "pathIdx": 1}],
  "paths": [
    [{"x":1,"y":2},{"x":2,"y":2}],
    [{"x":1,"y":7},{"x":2,"y":7}]
  ],
  "slots": [
    {"x": 3, "y": 1, "type": "high", "id": 0},
    {"x": 5, "y": 3, "type": "ground", "id": 1},
    {"x": 10, "y": 1, "type": "device", "id": 2}
  ],
  "numPaths": 2,
  "generated": true
}

要求：
1. 路径坐标必须连续（每步只能移动1格：上下左右）
2. 路径不能超出地图边界（0 <= x < width, 0 <= y < height）
3. 部署格不能在路径上
4. 核心位置在右侧 (x >= width-3)
5. slots 中 ground 至少5个、high 至少3个、device 至少1个
6. 给地图起一个好听的2-4字中文名`

	text, err := callLLM(snap, prompt, 0.95)
	if err != nil {
		return nil, err
	}

	cleaned := extractJSON(text)
	var mapData map[string]interface{}
	if err := json.Unmarshal([]byte(cleaned), &mapData); err != nil {
		return nil, fmt.Errorf("parse map JSON: %w", err)
	}

	if _, ok := mapData["paths"]; !ok {
		return nil, errors.New("AI 地图数据缺少 paths 字段")
	}

	mapData["id"] = fmt.Sprintf("ai_%d", time.Now().UnixMilli())
	return mapData, nil
}

// ==================== Fallback Mission Generator ====================

func generateFallbackMission() map[string]interface{} {
	biases := []string{"rush", "armor", "swarm", "air", "stealth"}
	bosses := []string{"shield_boss", "summon_boss", "dash_boss"}
	styles := []string{"ordered", "aggressive", "trickster"}

	bias := biases[rand.Intn(len(biases))]
	boss := bosses[rand.Intn(len(bosses))]
	style := styles[rand.Intn(len(styles))]

	waves := generateWaves(bias)
	events := generateEvents()

	flavorTexts := []string{
		"语噬潮从东方涌来，双门直道的哨站进入最后的暮光窗口……",
		"信标核心的光芒渐弱，协定师们必须在420秒内重建防线。",
		"暮光再次降临，这一次的潮汐带来了不同以往的威胁……",
		"哨站收到最后的信号：坚守420秒，援军即将抵达。",
		"规则正在被改写，趁暮光窗口尚在，守住最后的秩序之光。",
	}
	bossHints := map[string]string{
		"shield_boss": "护盾循环：抓住护盾消失后的输出窗口",
		"summon_boss": "召唤不断：清杂能力决定你能否持续集火",
		"dash_boss":   "阈值冲刺：留二线防守，控场越早越安全",
	}

	return map[string]interface{}{
		"enemyBias":  bias,
		"subBias":    biases[(indexOf(biases, bias)+1)%len(biases)],
		"bossType":   boss,
		"style":      style,
		"difficulty": 1 + rand.Intn(3),
		"affixes": []map[string]interface{}{
			{"name": "潮汐增幅", "desc": "敌人生命+8%", "type": "enemy_hp_mult", "value": 1.08},
		},
		"waves": waves,
		"bossWave": map[string]interface{}{
			"escorts": []map[string]interface{}{
				{"type": "swarm", "count": 4},
				{"type": "runner", "count": 2},
			},
		},
		"events":     events,
		"flavorText": flavorTexts[rand.Intn(len(flavorTexts))],
		"bossHint":   bossHints[boss],
		"endingText": "暮光窗口关闭，一切归于沉寂……直到下一次。",
	}
}

func generateWaves(bias string) []map[string]interface{} {
	waves := make([]map[string]interface{}, 6)

	templates := map[string][][]map[string]interface{}{
		"rush": {
			{{"type": "swarm", "count": 8, "path": 0, "delay": 0, "elite": false}, {"type": "swarm", "count": 6, "path": 1, "delay": 2, "elite": false}, {"type": "runner", "count": 2, "path": 0, "delay": 5, "elite": false}},
			{{"type": "runner", "count": 5, "path": 0, "delay": 0, "elite": false}, {"type": "runner", "count": 3, "path": 1, "delay": 3, "elite": false}, {"type": "swarm", "count": 4, "path": 1, "delay": 1, "elite": false}},
			{{"type": "runner", "count": 4, "path": 0, "delay": 0, "elite": false}, {"type": "shield", "count": 2, "path": 1, "delay": 2, "elite": false}, {"type": "swarm", "count": 6, "path": 0, "delay": 4, "elite": false}},
			{{"type": "runner", "count": 6, "path": 0, "delay": 0, "elite": false}, {"type": "runner", "count": 5, "path": 1, "delay": 1, "elite": false}, {"type": "runner", "count": 2, "path": 0, "delay": 5, "elite": true}},
			{{"type": "swarm", "count": 10, "path": 0, "delay": 0, "elite": false}, {"type": "swarm", "count": 8, "path": 1, "delay": 0, "elite": false}, {"type": "armored", "count": 2, "path": 0, "delay": 8, "elite": false}},
			{{"type": "runner", "count": 4, "path": 0, "delay": 0, "elite": false}, {"type": "armored", "count": 3, "path": 1, "delay": 3, "elite": false}, {"type": "runner", "count": 3, "path": 1, "delay": 0, "elite": true}},
		},
		"armor": {
			{{"type": "swarm", "count": 10, "path": 0, "delay": 0, "elite": false}, {"type": "swarm", "count": 8, "path": 1, "delay": 1, "elite": false}},
			{{"type": "armored", "count": 2, "path": 0, "delay": 0, "elite": false}, {"type": "swarm", "count": 6, "path": 1, "delay": 2, "elite": false}},
			{{"type": "armored", "count": 3, "path": 0, "delay": 0, "elite": false}, {"type": "shield", "count": 2, "path": 1, "delay": 3, "elite": false}, {"type": "swarm", "count": 4, "path": 0, "delay": 5, "elite": false}},
			{{"type": "armored", "count": 4, "path": 0, "delay": 0, "elite": false}, {"type": "armored", "count": 3, "path": 1, "delay": 2, "elite": false}, {"type": "armored", "count": 1, "path": 0, "delay": 8, "elite": true}},
			{{"type": "swarm", "count": 12, "path": 0, "delay": 0, "elite": false}, {"type": "swarm", "count": 10, "path": 1, "delay": 0, "elite": false}},
			{{"type": "armored", "count": 3, "path": 0, "delay": 0, "elite": false}, {"type": "shield", "count": 3, "path": 1, "delay": 2, "elite": false}, {"type": "armored", "count": 2, "path": 0, "delay": 5, "elite": true}},
		},
		"swarm": {
			{{"type": "swarm", "count": 12, "path": 0, "delay": 0, "elite": false}, {"type": "swarm", "count": 10, "path": 1, "delay": 0, "elite": false}},
			{{"type": "swarm", "count": 15, "path": 0, "delay": 0, "elite": false}, {"type": "swarm", "count": 12, "path": 1, "delay": 0, "elite": false}, {"type": "runner", "count": 3, "path": 0, "delay": 5, "elite": false}},
			{{"type": "swarm", "count": 10, "path": 0, "delay": 0, "elite": false}, {"type": "swarm", "count": 3, "path": 1, "delay": 0, "elite": true}, {"type": "swarm", "count": 8, "path": 1, "delay": 3, "elite": false}},
			{{"type": "swarm", "count": 18, "path": 0, "delay": 0, "elite": false}, {"type": "swarm", "count": 15, "path": 1, "delay": 0, "elite": false}, {"type": "armored", "count": 2, "path": 0, "delay": 8, "elite": false}},
			{{"type": "swarm", "count": 8, "path": 0, "delay": 0, "elite": false}, {"type": "runner", "count": 4, "path": 1, "delay": 3, "elite": false}},
			{{"type": "swarm", "count": 15, "path": 0, "delay": 0, "elite": false}, {"type": "armored", "count": 2, "path": 1, "delay": 2, "elite": false}, {"type": "swarm", "count": 10, "path": 1, "delay": 0, "elite": false}},
		},
		"air": {
			{{"type": "swarm", "count": 8, "path": 0, "delay": 0, "elite": false}, {"type": "swarm", "count": 6, "path": 1, "delay": 1, "elite": false}},
			{{"type": "flying", "count": 4, "path": 0, "delay": 0, "elite": false}, {"type": "swarm", "count": 6, "path": 1, "delay": 2, "elite": false}},
			{{"type": "armored", "count": 2, "path": 0, "delay": 0, "elite": false}, {"type": "flying", "count": 5, "path": 1, "delay": 3, "elite": false}},
			{{"type": "flying", "count": 6, "path": 0, "delay": 0, "elite": false}, {"type": "flying", "count": 2, "path": 1, "delay": 4, "elite": true}, {"type": "swarm", "count": 6, "path": 1, "delay": 1, "elite": false}},
			{{"type": "swarm", "count": 10, "path": 0, "delay": 0, "elite": false}, {"type": "flying", "count": 4, "path": 1, "delay": 3, "elite": false}},
			{{"type": "flying", "count": 6, "path": 0, "delay": 0, "elite": false}, {"type": "runner", "count": 4, "path": 1, "delay": 2, "elite": false}, {"type": "flying", "count": 2, "path": 1, "delay": 6, "elite": true}},
		},
		"stealth": {
			{{"type": "swarm", "count": 6, "path": 0, "delay": 0, "elite": false}, {"type": "stealth", "count": 3, "path": 1, "delay": 3, "elite": false}},
			{{"type": "stealth", "count": 5, "path": 0, "delay": 0, "elite": false}, {"type": "swarm", "count": 6, "path": 1, "delay": 2, "elite": false}},
			{{"type": "stealth", "count": 4, "path": 0, "delay": 0, "elite": false}, {"type": "runner", "count": 4, "path": 1, "delay": 2, "elite": false}},
			{{"type": "stealth", "count": 6, "path": 0, "delay": 0, "elite": false}, {"type": "stealth", "count": 2, "path": 1, "delay": 4, "elite": true}, {"type": "swarm", "count": 6, "path": 1, "delay": 1, "elite": false}},
			{{"type": "swarm", "count": 10, "path": 0, "delay": 0, "elite": false}, {"type": "stealth", "count": 4, "path": 1, "delay": 3, "elite": false}},
			{{"type": "stealth", "count": 6, "path": 0, "delay": 0, "elite": false}, {"type": "armored", "count": 2, "path": 1, "delay": 3, "elite": false}, {"type": "stealth", "count": 2, "path": 0, "delay": 6, "elite": true}},
		},
	}

	t, ok := templates[bias]
	if !ok {
		t = templates["swarm"]
	}

	for i := 0; i < 6; i++ {
		waves[i] = map[string]interface{}{
			"enemies": t[i],
		}
	}
	return waves
}

func generateEvents() []map[string]interface{} {
	pool2 := []map[string]interface{}{
		{
			"name": "协定税", "timing": "after_wave_2",
			"optionA": map[string]interface{}{"name": "紧急资金", "desc": "立刻+50金币，但全体攻击-6%", "effects": []map[string]interface{}{{"type": "gold_bonus", "value": 50}, {"type": "atk_mult", "value": 0.94}}},
			"optionB": map[string]interface{}{"name": "长期收益", "desc": "金币获取+10%，但敌人速度+6%", "effects": []map[string]interface{}{{"type": "gold_rate_mult", "value": 1.1}, {"type": "enemy_speed_mult", "value": 1.06}}},
		},
		{
			"name": "加速薪火", "timing": "after_wave_2",
			"optionA": map[string]interface{}{"name": "加速产费", "desc": "DP回复+15%，但升级费用+10%", "effects": []map[string]interface{}{{"type": "dp_rate_mult", "value": 1.15}}},
			"optionB": map[string]interface{}{"name": "节省升级", "desc": "升级费用-10%，但DP回复-8%", "effects": []map[string]interface{}{{"type": "dp_rate_mult", "value": 0.92}}},
		},
		{
			"name": "信标加固", "timing": "after_wave_2",
			"optionA": map[string]interface{}{"name": "加固核心", "desc": "核心耐久+1，但金币获取-10%", "effects": []map[string]interface{}{{"type": "core_hp", "value": 1}}},
			"optionB": map[string]interface{}{"name": "削弱敌军", "desc": "下一波敌人数量-10%", "effects": []map[string]interface{}{{"type": "enemy_count_mult", "value": 0.9}}},
		},
	}
	pool4 := []map[string]interface{}{
		{
			"name": "火力倾斜", "timing": "after_wave_4",
			"optionA": map[string]interface{}{"name": "远程强化", "desc": "远程单位伤害+12%，近战生命-8%", "effects": []map[string]interface{}{{"type": "ranged_atk_mult", "value": 1.12}, {"type": "melee_hp_mult", "value": 0.92}}},
			"optionB": map[string]interface{}{"name": "近战强化", "desc": "近战生命+12%，远程攻速-6%", "effects": []map[string]interface{}{{"type": "melee_hp_mult", "value": 1.12}, {"type": "ranged_spd_mult", "value": 0.94}}},
		},
		{
			"name": "破甲协定", "timing": "after_wave_4",
			"optionA": map[string]interface{}{"name": "破甲强化", "desc": "对重甲增伤+15%，对群潮伤害-6%", "effects": []map[string]interface{}{{"type": "vs_armor_mult", "value": 1.15}, {"type": "vs_swarm_mult", "value": 0.94}}},
			"optionB": map[string]interface{}{"name": "清群强化", "desc": "对群潮增伤+15%，对重甲-6%", "effects": []map[string]interface{}{{"type": "vs_swarm_mult", "value": 1.15}, {"type": "vs_armor_mult", "value": 0.94}}},
		},
		{
			"name": "临界爆发", "timing": "after_wave_4",
			"optionA": map[string]interface{}{"name": "全局爆发", "desc": "20秒全体伤害+20%，但Boss血量+12%", "effects": []map[string]interface{}{{"type": "atk_mult", "value": 1.2}, {"type": "boss_hp_mult", "value": 1.12}}},
			"optionB": map[string]interface{}{"name": "削弱Boss", "desc": "Boss血量-10%", "effects": []map[string]interface{}{{"type": "boss_hp_mult", "value": 0.9}}},
		},
	}

	return []map[string]interface{}{
		pool2[rand.Intn(len(pool2))],
		pool4[rand.Intn(len(pool4))],
	}
}

func indexOf(slice []string, val string) int {
	for i, v := range slice {
		if v == val {
			return i
		}
	}
	return 0
}
