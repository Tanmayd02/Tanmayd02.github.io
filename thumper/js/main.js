/* The site used to start from this file. Browsers may hold the old page for a few minutes after the move to a
   built version; this fetches the new one. Safe to delete from February 2027. */
if (!sessionStorage.getItem('thumper-moved')) {
  sessionStorage.setItem('thumper-moved', '1');
  location.reload();
}
