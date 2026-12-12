// apply the saved look before the page draws, so it never flashes the other theme
try {
  if (localStorage.getItem('apex:theme') === 'disco') {
    document.documentElement.dataset.theme = 'disco'
    document.querySelector('meta[name="theme-color"]').setAttribute('content', '#120A1C')
  }
} catch (e) {}