import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
  Animated,
  Switch,
  RefreshControl,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import NavBar from './NavBar';
import { auth, firestore } from '../firebaseConfig';
import CreatePostModal from './CreatePostModal';
import { useFonts } from 'expo-font';
import { useTheme } from 'react-native-paper';
import { collection, getDocs, query, orderBy, doc, getDoc, updateDoc, setDoc, deleteDoc } from 'firebase/firestore';
import CommentModal from './CommentModal'; // Import the CommentModal component
import EditPostModal from './EditPostModal'; 
import { ActivityIndicator } from 'react-native';
import { formatDistanceToNow } from 'date-fns';



const HomeScreen = ({ navigation, toggleTheme, isDarkTheme }) => {
  const { colors } = useTheme();
  const [isCreatePostModalVisible, setCreatePostModalVisible] = useState(false);
  const [isMenuModalVisible, setMenuModalVisible] = useState(false);
  const [isSettingsModalVisible, setSettingsModalVisible] = useState(false);
  const [posts, setPosts] = useState([]);
  const [userVotes, setUserVotes] = useState({}); // Track user votes
  const [iconScales, setIconScales] = useState({
    home: new Animated.Value(1),
    search: new Animated.Value(1),
    add: new Animated.Value(1),
    bell: new Animated.Value(1),
    user: new Animated.Value(1),
  });
  const [activeNav, setActiveNav] = useState('home');
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState({});
  const [fontsLoaded] = useFonts({
    Poppins: require('../assets/fonts/Poppins-Regular.ttf'),
  });
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState(null);
  const [isCommentModalVisible, setCommentModalVisible] = useState(false);
 const [dropdownMenu, setDropdownMenu] = useState(null); 
  const [isEditPostModalVisible, setEditPostModalVisible] = useState(false);
const [currentPostContent, setCurrentPostContent] = useState({ title: '', body: '' });
const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        setUser(user);
        await fetchUserData(user.email); // Fetch user data
        await fetchAllPosts(); // Fetch all posts
      } else {
        navigation.navigate('Login');
      }
    });

    return unsubscribe;
  }, []);
  const openCommentModal = (postId) => {
    setSelectedPostId(postId);
    setCommentModalVisible(true);
  };

  const closeCommentModal = () => {
    setSelectedPostId(null);
    setCommentModalVisible(false);
  };

  const fetchUserData = async (email) => {
    const userRef = doc(firestore, 'users', email);
    const docSnap = await getDoc(userRef);
    if (docSnap.exists()) {
      setUserData(docSnap.data());
    } else {
      console.log('No user data found for:', email);
    }
  };

  const fetchAllPosts = async () => {
  try {
    const postsRef = collection(firestore, 'posts');
    const q = query(postsRef, orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);

    const fetchedPosts = querySnapshot.docs.map(async (docSnapshot) => {
      const postData = docSnapshot.data();

      // Initialize missing fields
      if (postData.upvotes === undefined) {
        await updateDoc(docSnapshot.ref, { upvotes: 0 });
        postData.upvotes = 0;
      }
      if (postData.downvotes === undefined) {
        await updateDoc(docSnapshot.ref, { downvotes: 0 });
        postData.downvotes = 0;
      }
      if (postData.voters === undefined) {
        await updateDoc(docSnapshot.ref, { voters: {} });
        postData.voters = {};
      }

      // Ensure displayName is defined
      return { id: docSnapshot.id, ...postData, displayName: postData.displayName || 'Anonymous' };
    });

    const postsWithVotes = await Promise.all(fetchedPosts);
    setPosts(postsWithVotes);

  } catch (error) {
    console.error('Error fetching posts:', error);
  }
};

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchAllPosts();
    setRefreshing(false);
  }, []);

  const toggleCreatePostModal = () => {
    setCreatePostModalVisible(!isCreatePostModalVisible);
  };

  const toggleMenuModal = () => {
    setMenuModalVisible((prev) => !prev);
  };

  const handleSettings = () => {
    setMenuModalVisible(false);
    setSettingsModalVisible(true);
  };

  const handleLogout = () => {
    auth.signOut().then(() => {
      setMenuModalVisible(false);
      navigation.navigate('Login');
    }).catch((error) => {
      console.error('Error logging out: ', error);
    });
  };

  const addNewPost = (newPost) => {
    setPosts((prevPosts) => [newPost, ...prevPosts]);
  };

 const handleVote = async (postId, voteType) => {
  setIsLoading(true); // Start loading

  const postRef = doc(firestore, 'posts', postId);
  const userEmail = user?.email?.toLowerCase().trim();

  if (!userEmail) {
    console.error('User email is not available.');
    setIsLoading(false); // End loading
    return;
  }

  try {
    // Fetch the current post data
    const postSnap = await getDoc(postRef);
    const postData = postSnap.data();

    if (!postData) {
      throw new Error('Post does not exist');
    }

    // Fetch current votes
    const { upvotes, downvotes, voters } = postData;

    // Determine the user's previous vote
    const previousVote = voters ? voters[userEmail] : null;

    let updatedUpvotes = upvotes || 0;
    let updatedDownvotes = downvotes || 0;
    const updatedVoters = { ...voters };

    if (previousVote) {
      if (previousVote === voteType) {
        // Remove the vote
        if (voteType === 'upvotes') {
          updatedUpvotes -= 1;
        } else {
          updatedDownvotes -= 1;
        }
        // Remove the user's vote from the voters field
        delete updatedVoters[userEmail];
      } else {
        // Change vote
        if (previousVote === 'upvotes') {
          updatedUpvotes -= 1;
        } else {
          updatedDownvotes -= 1;
        }
        if (voteType === 'upvotes') {
          updatedUpvotes += 1;
        } else {
          updatedDownvotes += 1;
        }
        // Update the user's vote in the voters field
        updatedVoters[userEmail] = voteType;
      }
    } else {
      // New vote
      if (voteType === 'upvotes') {
        updatedUpvotes += 1;
      } else {
        updatedDownvotes += 1;
      }
      // Add the user's vote to the voters field
      updatedVoters[userEmail] = voteType;
    }

    // Update the post document
    await updateDoc(postRef, { 
      upvotes: updatedUpvotes, 
      downvotes: updatedDownvotes,
      voters: updatedVoters 
    });

    console.log(`Post ${postId} updated. New upvotes: ${updatedUpvotes}, downvotes: ${updatedDownvotes}`);

    // Check if the upvotes are less than or equal to 2 and delete if so
    if (updatedUpvotes <= 2) {
      await deleteDoc(postRef);
      console.log(`Post ${postId} deleted due to low upvotes.`);
    } else {
      // Update local state
      setPosts((prevPosts) => 
        prevPosts.map((post) => 
          post.id === postId 
            ? { ...post, upvotes: updatedUpvotes, downvotes: updatedDownvotes } 
            : post
        )
      );
    }

  } catch (error) {
    console.error('Error handling vote:', error);
  } finally {
    setIsLoading(false); // End loading
  }
};




const handleMenuPress = (postId) => {
  if (dropdownMenu === postId) {
    setDropdownMenu(null);
  } else {
    setDropdownMenu(postId);
  }
};

const handleEditPost = (postId, currentContent) => {
  setCurrentPostContent(currentContent);
  setSelectedPostId(postId);
  setEditPostModalVisible(true);
};

const handleSaveEdit = async (editedContent) => {
  const postRef = doc(firestore, 'posts', selectedPostId);
  await updateDoc(postRef, {
    title: editedContent.title,
    body: editedContent.body,
  });
  setEditPostModalVisible(false);
  await fetchAllPosts(); // Refresh posts after editing
};

// Include the EditPostModal component
const handleDeletePost = async (postId) => {
    try {
      await deleteDoc(doc(firestore, 'posts', postId));
      await fetchAllPosts(); // Refresh posts after deletion
      setDropdownMenu(null);
    } catch (error) {
      console.error('Error deleting post:', error);
    }
  };
  
 const renderNewsFeed = () => {
  return posts.map((post) => (
    <View key={post.id} style={styles.feedItem}>
      <View style={styles.feedHeader}>
        <Image
          source={{ uri: post.photoURL || 'https://via.placeholder.com/50' }}
          style={styles.profileImage}
        />
        <View style={styles.feedHeaderText}>
          <Text style={[styles.feedAuthor, { color: colors.text }]}>
            {post.displayName}
          </Text>
          {post.location ? (
            <Text style={[styles.feedLocation, { color: colors.text }]}>
              Location: {post.location.latitude}, {post.location.longitude}
            </Text>
          ) : (
            <Text style={[styles.feedLocation, { color: colors.text }]}>
              Location: Not available
            </Text>
          )}
        </View>
        {user && user.email === post.id && (
          <TouchableOpacity onPress={() => handleMenuPress(post.id)} style={styles.menuButton}>
            <MaterialIcons name="more-vert" size={24} color={colors.text} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.feedContent}>
        {post.imageURL ? (
          <Image source={{ uri: post.imageURL }} style={styles.feedImage} />
        ) : null}
        <Text style={[styles.feedTitle, { color: colors.text }]}>
          {post.title}
        </Text>
        <Text style={[styles.feedBody, { color: colors.text }]}>
          {post.body}
        </Text>
        <Text style={styles.postDate}>
          {formatDistanceToNow(new Date(post.createdAt?.toDate() || new Date()), { addSuffix: true })}
        </Text>

        <View style={styles.voteContainer}>
          <TouchableOpacity onPress={() => handleVote(post.id, 'upvotes')}>
            <MaterialIcons
              name="thumb-up"
              size={24}
              color={userVotes[post.id] === 'upvotes' ? '#E0C55B' : colors.text}
            />
          </TouchableOpacity>
          <Text style={styles.voteCount}>{post.upvotes || 0}</Text>
          <TouchableOpacity onPress={() => handleVote(post.id, 'downvotes')}>
            <MaterialIcons
              name="thumb-down"
              size={24}
              color={userVotes[post.id] === 'downvotes' ? '#E0C55B' : colors.text}
            />
          </TouchableOpacity>
          <Text style={styles.voteCount}>{post.downvotes || 0}</Text>
        </View>

        <TouchableOpacity onPress={() => openCommentModal(post.id)}>
          <Text style={[styles.commentButton, { color: colors.primary }]}>
            View Comments
          </Text>
        </TouchableOpacity>
      </View>

      {dropdownMenu === post.id && (
        <View style={styles.dropdownMenu}>
          <TouchableOpacity 
            onPress={() => handleEditPost(post.id, { title: post.title, body: post.body })} 
            style={styles.dropdownItem}
          >
            <Text style={styles.dropdownText}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleDeletePost(post.id)} style={styles.dropdownItem}>
            <Text style={styles.dropdownText}>Delete</Text>
          </TouchableOpacity>
          
        </View>
      )}
    </View>
  ));
};


  const animateIcon = (iconName) => {
    Animated.sequence([
      Animated.timing(iconScales[iconName], {
        toValue: 0.8,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(iconScales[iconName], {
        toValue: 1.2,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(iconScales[iconName], {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const setActiveScreen = (screen, navButton) => {
    setActiveNav(navButton);
    navigation.navigate(screen);
  };

  const handleCreatePost = () => {
    setCreatePostModalVisible(true);
  };

  if (!fontsLoaded) {
    return null;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
    {isLoading && (
      <View style={styles.loadingOverlay}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    )}
      <EditPostModal
        visible={isEditPostModalVisible}
        onClose={() => setEditPostModalVisible(false)}
        onSubmit={handleSaveEdit}
        currentPostContent={currentPostContent}
      />
      <CreatePostModal
        visible={isCreatePostModalVisible}
        onClose={() => {
          setCreatePostModalVisible(false);
        }}
        onSubmit={addNewPost}
        userId={user?.uid}
      />

      <CommentModal
        visible={isCommentModalVisible}
        onClose={closeCommentModal}
        postId={selectedPostId}
      />

      <Modal
        visible={isMenuModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={toggleMenuModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.background }]}>
            <TouchableOpacity onPress={handleSettings}>
              <Text style={[styles.modalText1, { color: colors.text }]}>Settings</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleLogout}>
              <Text style={[styles.modalText2, { color: colors.text }]}>Logout</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={isSettingsModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSettingsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.background }]}>
            <View style={styles.settingOption}>
              <Text style={[styles.settingText, { color: colors.text }]}>Dark Mode</Text>
              <Switch value={isDarkTheme} onValueChange={toggleTheme} />
            </View>
            <TouchableOpacity onPress={() => setSettingsModalVisible(false)}>
              <Text style={[styles.modalText2, { color: colors.text }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <View style={styles.createPostButtonContainer}>
        <TouchableOpacity style={styles.createPostButton} onPress={handleCreatePost}>
          <Text style={styles.createPostText}>CREATE POST</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.headerHead}>
        <Image source={require('../assets/icon.png')} style={styles.headerIcon} />
        <Text style={[styles.headerTitle, { color: colors.text }]}>RoadGuard</Text>
        <TouchableOpacity style={styles.menuIconContainer} onPress={toggleMenuModal}>
          <MaterialIcons name="menu" size={30} color={colors.text} />
        </TouchableOpacity>

        {user && (
          <TouchableOpacity style={styles.profileIconContainer} onPress={() => navigation.navigate('Profile')}>
            <Image
              source={{ uri: userData.photoURL || 'https://via.placeholder.com/150' }}
              style={styles.profileIcon}
            />
          </TouchableOpacity>
        )}
        
      </View>

      <ScrollView
        style={[styles.newsFeedContainer, { backgroundColor: colors.background }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
          />
        }
      >
        {renderNewsFeed()}
      </ScrollView>

      <NavBar
        navigation={navigation}
        animateIcon={animateIcon}
        activeNav={activeNav}
        setActiveScreen={setActiveScreen}
        iconScales={iconScales}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)', // Semi-transparent background
    zIndex: 10,
  },
  container: {
    flex: 1,
    paddingTop: 15,
  },
  createPostButtonContainer: {
    marginTop: 20,
    alignItems: 'center',
  },
   commentButton: {
    marginTop: 10,
    fontSize: 16,
    fontWeight: 'bold',
  },
  headerHead: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    padding: 20,
    height: 120,
    zIndex: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 5,
  },
  headerIcon: {
    width: 50,
    height: 50,
    position: 'absolute',
    top: 55,
    left: 15,
    zIndex: 1,
    borderRadius: 5,
    borderColor: '#7C7A7A',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
  headerTitle: {
    fontSize: 25,
    fontWeight: 'bold',
    position: 'absolute',
    top: 65,
    left: 75,
  },
  menuIconContainer: {
    position: 'absolute',
    top: 60,
    right: 20,
  },
  profileIconContainer: {
    position: 'absolute',
    top: 60,
    right: 60,
  },
  profileIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#000',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  modalContent: {
    padding: 50,
    borderRadius: 10,
    width: '80%',
    textAlign: 'center',
    justifyContent: 'center',
    alignContent: 'center',
    alignItems: 'center',
  },
  modalText1: {
    backgroundColor: '#E0C55B',
    padding: 20,
    width: 200,
    borderRadius: 50,
    fontSize: 18,
    margin: 20,
    color: '#000',
  },
  modalText2: {
    backgroundColor: '#545151',
    padding: 20,
    width: 200,
    borderRadius: 50,
    fontSize: 18,
    margin: 20,
    color: '#fff',
  },
  newsFeedContainer: {
    marginTop: 140,
    padding: 10,
  },
   feedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  profileImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginRight: 10,
  },
  feedAuthor: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 5,
    fontFamily: 'Poppins',
  },
  feedItem: {
    backgroundColor: '#fff',
    borderRadius: 10,
    marginBottom: 20,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
  },
  feedContent: {
    flex: 1,
  },
  feedTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
    fontFamily: 'Poppins',
  },
  feedBody: {
    fontSize: 14,
    marginBottom: 10,
    fontFamily: 'Poppins',
  },
  feedLocation: {
    fontSize: 12,
    marginBottom: 5,
    fontStyle: 'italic',
    fontFamily: 'Poppins',
  },
  feedImage: {
    width: '100%',
    height: 200,
    borderRadius: 10,
    marginBottom: 10,
  },
  createPostButton: {
    position: 'absolute',
    right: 7,
    top: 100,
    backgroundColor: '#E0C55B',
    padding: 10,
    paddingVertical: 13,
    borderRadius: 30,
    flexDirection: 'row',
    width: '35%',
    textAlign: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 5,
  },
  createPostText: {
    color: '#000',
    fontSize: 12,
    fontWeight: 'bold',
  },
  settingOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingVertical: 10,
  },
  settingText: {
    fontSize: 18,
  },
  voteContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  voteCount: {
    fontSize: 14,
    marginHorizontal: 10,
  },
   menuButton: {
    marginLeft: 'auto',
  },
  dropdownMenu: {
  position: 'absolute',
  top: 40,
  right: 0,
  backgroundColor: '#fff',
  borderRadius: 5,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.2,
  shadowRadius: 5,
  elevation: 3,
  width: 150,
},
dropdownItem: {
  padding: 10,
  borderBottomWidth: 1,
  borderBottomColor: '#ddd',
},
dropdownText: {
  fontSize: 16,
  color: '#000',
},
});

export default HomeScreen;
