// Local-only adapter for LM Studio's OpenAI-compatible endpoint.
export function localAnalysis() {
  return { name: 'local-face-analysis', configureServer(server) {
    server.middlewares.use('/api/local-analysis', async (req, res) => {
      res.setHeader('Content-Type', 'application/json');
      function fail(status, error) {
        res.statusCode = status;
        res.end(JSON.stringify({ error }));
      }
      if (req.method !== 'POST' || req.headers.origin !== 'http://' + req.headers.host ||
          !req.headers['content-type']?.startsWith('application/json')) {
        return fail(403, 'Open the dashboard on this computer.');
      }
      try {
        let body = '';
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 24000000) return fail(413, 'Choose a smaller photograph.');
        }
        const {prompt, imageBase64, retry} = JSON.parse(body);
        const base = 'http://127.0.0.1:1234/v1';
        const models = await (await fetch(base + '/models')).json();
        const model = models.data?.[0]?.id;
        if (!model) return fail(503, 'Load a vision model in LM Studio.');
        const content = [{ type: 'text', text: prompt }];
        if (imageBase64) content.push({type:'image_url', image_url:{url:'data:image/jpeg;base64,' + imageBase64}});
        const result = await fetch(base + '/chat/completions', {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({model, messages:[{role:'user', content}], temperature:0.2, ...(retry ? {max_tokens: 2048} : {})})
        });
        const data = await result.json();
        const answer = data.choices?.[0]?.message?.content;
        if (!result.ok || !answer) return fail(502, data.error?.message || 'The model returned no report.');
        res.end(JSON.stringify({content:answer, finishReason:data.choices[0].finish_reason}));
      } catch {
        fail(502, 'Start the LM Studio server on port 1234 with one vision model loaded, then retry.');
      }
    });
  }};
}
