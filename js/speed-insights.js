/**
 * Vercel Speed Insights integration
 * This file loads and initializes Speed Insights for the application
 */
(function() {
  'use strict';
  
  // Initialize the Speed Insights queue
  if (!window.si) {
    window.si = function(...params) {
      window.siq = window.siq || [];
      window.siq.push(params);
    };
  }
  
  // Load the Speed Insights script
  function loadSpeedInsights() {
    // Check if script is already loaded
    const scriptSrc = '/_vercel/speed-insights/script.js';
    if (document.head.querySelector(`script[src*="${scriptSrc}"]`)) {
      return;
    }
    
    // Create and configure the script element
    const script = document.createElement('script');
    script.src = scriptSrc;
    script.defer = true;
    
    // Add SDK metadata
    script.dataset.sdkn = '@vercel/speed-insights';
    script.dataset.sdkv = '2.1.1';
    
    // Error handling
    script.onerror = function() {
      console.log(
        '[Vercel Speed Insights] Failed to load script from ' + scriptSrc + 
        '. Please check if any content blockers are enabled and try again.'
      );
    };
    
    // Append to document head
    document.head.appendChild(script);
  }
  
  // Load when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadSpeedInsights);
  } else {
    loadSpeedInsights();
  }
})();
