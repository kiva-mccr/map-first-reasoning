/* ---------- the folder that keeps the LLMs (llm-folder.js) ---------- */
/* The line stands there without an LLM too, or the page would jump when a queue goes from one kind of map to the other. */
function drawLLMs() {
  const at = llmFolder.name();
  $('llmline').hidden = !llmFolder.canPick || outside();
  $('llmsay').textContent = at
    ? `The LLMs are kept in your folder “${at}”.`
    : 'The LLMs go in a folder you choose, so other pages can use them too.';
  $('llmpick').textContent = at ? 'Change folder' : 'Choose a folder';
  $('llmpick').disabled = !!running || loading;
}
/* Asks for the folder if that is needed. Gives what went wrong in words, or nothing. */
let asking = false;
async function askFolder(ask = llmFolder.ready) {
  if (asking) return 'Chrome is already asking for a folder.';
  asking = true;
  try {
    await ask();
    return '';
  } catch (e) {
    return e?.name === 'AbortError'
      ? 'Choose a folder for the LLMs first, for example a new one called LLMs.'
      : e?.name === 'SecurityError' || e?.name === 'NotAllowedError'
        ? 'Chrome has closed the folder with the LLMs to this page. Press the button again and allow it.'
        : `Chrome did not open that folder: ${e?.message ?? e}`;
  } finally {
    asking = false;
    drawLLMs();
  }
}
$('llmpick').onclick = async () => trouble(await askFolder(llmFolder.pick));
llmFolder.recalled.then(drawLLMs);
