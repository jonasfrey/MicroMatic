// One page at a time. The camera and the serial port of the microscope serve
// one page of the application: a second one, in another tab or in another
// browser, cannot work next to it. The app server knows the pages that run the
// application and tells a page that has just loaded whether it may start.
// No Deno in here, so it can be tested on its own.

// readyState of a WebSocket whose connection is open
let N_STATE__OPEN = 1;

let f_o_page_registry = function(){
    // the sockets of the pages that run the application
    let a_o_socket = [];
    return {
        // whether the page behind o_socket runs the application.
        // s_state 'asking':  a page that has just loaded. it runs when no other page does.
        // s_state 'running': a page that runs says so again after it lost the connection:
        //                    it holds the camera and the serial port, whoever else there is.
        f_b_running: function(o_socket, s_state){
            let b_other = a_o_socket.some(function(o){ return o !== o_socket && o.readyState === N_STATE__OPEN; });
            let b_running = s_state === 'running' || !b_other;
            if(b_running && !a_o_socket.includes(o_socket)) a_o_socket.push(o_socket);
            return b_running;
        },
        // the page is gone: its connection has ended
        f_remove: function(o_socket){
            a_o_socket = a_o_socket.filter(function(o){ return o !== o_socket; });
        },
    };
};

export { f_o_page_registry };
